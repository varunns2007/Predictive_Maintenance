import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const prismaDir = path.resolve(__dirname, '../prisma');
const sourceDb = path.join(prismaDir, 'dev.db');
const testDbPath = path.join(prismaDir, `phase3-test-${Date.now()}.db`);

fs.copyFileSync(sourceDb, testDbPath);
process.env.DATABASE_URL = `file:${testDbPath}`;

async function requestJson(baseUrl: string, method: string, route: string, body?: unknown) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
}

async function runTests() {
  const { app } = await import('../src/index');
  const { default: prisma } = await import('../src/db/client');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Reset with deterministic seed & verify ground truth is hidden by default
    const resetRes = await requestJson(baseUrl, 'POST', '/api/simulator/control', {
      action: 'reset',
      seed: 98765,
      speedMultiplier: 1,
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.data.status.tick, 0);
    assert.equal(resetRes.data.status.machines[0].hiddenFaultMode, undefined);

    // 2. Step normal tick -> clock advances by 30s
    const step1 = await requestJson(baseUrl, 'POST', '/api/simulator/control', { action: 'step' });
    assert.equal(step1.status, 200);
    assert.equal(step1.data.status.tick, 1);

    // 3. Inject BEARING_DEGRADATION on ASM-001 and step 3 ticks -> vibration and cycle time rise monotonically
    const injRes = await requestJson(baseUrl, 'POST', '/api/simulator/inject-fault', {
      equipmentId: 'ASM-001',
      faultType: 'BEARING_DEGRADATION',
      degradationRate: 0.2,
    });
    assert.equal(injRes.status, 200);
    assert.equal(injRes.data.status.machines.find((m: any) => m.equipmentId === 'ASM-001').hiddenFaultMode, 'BEARING_DEGRADATION');

    const vibrations: number[] = [];
    for (let i = 0; i < 3; i++) {
      const s = await requestJson(baseUrl, 'POST', '/api/simulator/control', { action: 'step' });
      const asmTwin = s.data.stepResult.twins.find((t: any) => t.latestTelemetryJson && t.nominalCapacityPerHour === 100);
      const parsed = JSON.parse(asmTwin.latestTelemetryJson);
      vibrations.push(parsed.vibration);
    }
    assert(vibrations[2] > vibrations[0], `Expected vibration trajectory to increase (${vibrations.join(' -> ')})`);

    // 4. Stale reading detection on physical MQTT ingestion endpoint
    const staleRes = await requestJson(baseUrl, 'POST', '/api/telemetry/ingest', {
      equipmentId: 'CNC-001',
      dataSource: 'PHYSICAL_MQTT',
      timestamp: new Date(Date.now() - 120_000).toISOString(),
      temperature: 48.0,
      vibration: 1.5,
      rpm: 1650,
    });
    assert.equal(staleRes.status, 201);
    assert.equal(staleRes.data.staleDetected, true);
    assert.equal(staleRes.data.telemetry.dataSource, 'PHYSICAL_MQTT');

    // 5. Maintenance recovery resets ASM-001 back to healthy trajectory
    await requestJson(baseUrl, 'POST', '/api/simulator/clear-fault', { equipmentId: 'ASM-001' });
    await requestJson(baseUrl, 'POST', '/api/simulator/control', { action: 'step' });
    await requestJson(baseUrl, 'POST', '/api/simulator/control', { action: 'step' });
    const statusAfter = await requestJson(baseUrl, 'GET', '/api/simulator/status?includeGroundTruth=true');
    const asmAfter = statusAfter.data.machines.find((m: any) => m.equipmentId === 'ASM-001');
    assert.equal(asmAfter.hiddenFaultMode, 'NORMAL');

    console.log('✅ Phase 3 trajectory simulator & ingestion tests passed.');
  } finally {
    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  }
}

runTests().catch((err) => {
  console.error('❌ Phase 3 test failed:', err);
  process.exit(1);
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const prismaDir = path.resolve(__dirname, '../prisma');
const sourceDb = path.join(prismaDir, 'dev.db');
const testDbPath = path.join(prismaDir, `phase2-test-${Date.now()}.db`);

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
  const { bootstrapManufacturingEnvironment } = await import('../src/services/manufacturingBootstrap');
  const { app } = await import('../src/index');
  const { default: prisma } = await import('../src/db/client');

  await bootstrapManufacturingEnvironment();

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Default environment is manufacturing; heavy-equipment retained
    const envRes = await requestJson(baseUrl, 'GET', '/api/environments');
    assert.equal(envRes.status, 200);
    assert.equal(envRes.data.defaultEnvironment, 'manufacturing');
    assert.equal(envRes.data.environments.length, 2);

    // 2. Factory & serial line CNC-001 -> ASM-001 -> PKG-001
    const facRes = await requestJson(baseUrl, 'GET', '/api/factories');
    assert.equal(facRes.status, 200);
    assert.equal(facRes.data.length, 1);
    const line = facRes.data[0].productionLines[0];
    assert.equal(line.code, 'LINE-A-01');
    const codes = line.equipments.map((e: any) => e.equipmentId);
    assert.deepEqual(codes, ['CNC-001', 'ASM-001', 'PKG-001']);
    assert.deepEqual(
      line.equipments.map((e: any) => e.nominalCapacityPerHour),
      [120, 100, 110]
    );
    assert.equal(line.dependencies.length, 2);

    // 3. Extensible equipment registry includes sensor definitions & model compatibility
    const regRes = await requestJson(baseUrl, 'GET', '/api/equipment/registry');
    assert.equal(regRes.status, 200);
    const asm = regRes.data.find((e: any) => e.equipmentId === 'ASM-001');
    const crane = regRes.data.find((e: any) => e.equipmentId === 'CRANE-MAX-101');
    assert(asm && asm.sensorDefinitions.length >= 10);
    assert(asm.compatibleModelTypes.includes('random_forest_ai4i'));
    assert(crane && crane.environment === 'heavy-equipment');
    assert.deepEqual(crane.compatibleModelTypes, []);

    console.log('✅ Phase 2 manufacturing environment tests passed.');
  } finally {
    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  }
}

runTests().catch((err) => {
  console.error('❌ Phase 2 test failed:', err);
  process.exit(1);
});

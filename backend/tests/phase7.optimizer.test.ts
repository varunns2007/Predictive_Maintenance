import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

const prismaDir = path.resolve(__dirname, '../prisma');
const sourceDb = path.join(prismaDir, 'dev.db');
const testDbPath = path.join(prismaDir, `phase7-test-${Date.now()}.db`);

fs.copyFileSync(sourceDb, testDbPath);
process.env.DATABASE_URL = `file:${testDbPath}`;
const PY_PORT = 18801;
process.env.INTELLIGENCE_SERVICE_URL = `http://127.0.0.1:${PY_PORT}`;

async function waitForPython(url: string) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${url}/health`);
      if (r.ok) return;
    } catch { /* wait */ }
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error('Python intelligence test server did not start in time');
}

async function runTests() {
  const rootDir = path.resolve(__dirname, '../..');
  const pyExe = path.join(rootDir, 'intelligence', '.venv', 'Scripts', 'python.exe');
  const pyProc = spawn(
    pyExe,
    ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', String(PY_PORT)],
    { cwd: path.join(rootDir, 'intelligence'), stdio: 'pipe' }
  );

  const { app } = await import('../src/index');
  const { default: prisma } = await import('../src/db/client');
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await waitForPython(`http://127.0.0.1:${PY_PORT}`);

    // Put ASM-001 into elevated failure risk & degraded state
    const asm = await prisma.equipment.findUnique({ where: { equipmentId: 'ASM-001' } });
    assert(asm);
    await prisma.digitalTwinState.update({
      where: { equipmentId: asm.id },
      data: {
        operatingStatus: 'CRITICAL',
        predictedFailureProb: 0.75,
        currentCycleTimeSec: 52.0,
        latestTelemetryJson: JSON.stringify({ temperature: 76.0, vibration: 4.7, rpm: 1220 }),
      },
    });
    const twinBefore = await prisma.digitalTwinState.findUnique({ where: { equipmentId: asm.id } });

    // Run SimPy what-if + compliance-constrained optimizer
    const simRes = await fetch(`${baseUrl}/api/simulations/what-if`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetEquipmentId: 'ASM-001',
        horizonHours: 8,
        replications: 4,
        seed: 2026,
      }),
    });
    assert.equal(simRes.status, 201);
    const simData = await simRes.json();

    // Isolation check: live DigitalTwinState version & values untouched by simulation
    const twinAfter = await prisma.digitalTwinState.findUnique({ where: { equipmentId: asm.id } });
    assert.equal(twinAfter?.version, twinBefore?.version);
    assert.equal(twinAfter?.operatingStatus, 'CRITICAL');

    // Non-compliant scenario rejection check
    const delaySc = simData.scenarios.find((s: any) => s.scenarioKey === 'DELAY_MAINTENANCE');
    const redistSc = simData.scenarios.find((s: any) => s.scenarioKey === 'REDISTRIBUTE_WORKLOAD');
    assert.equal(delaySc.isCompliant, false);
    assert.equal(redistSc.isCompliant, false);

    // Recommendation check & mandatory human approval gate
    assert(simData.recommendation, 'Expected a recommended compliant scenario');
    const recId = simData.recommendation.id;

    // Executing without approval must fail
    const unapprovedExec = await fetch(`${baseUrl}/api/recommendations/${recId}/execute-simulated`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ executor: 'Test Operator' }),
    });
    assert.equal(unapprovedExec.status, 400);

    // Approve then execute simulated maintenance
    const approveRes = await fetch(`${baseUrl}/api/recommendations/${recId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewer: 'Plant Manager' }),
    });
    assert.equal(approveRes.status, 200);

    const execRes = await fetch(`${baseUrl}/api/recommendations/${recId}/execute-simulated`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ executor: 'Plant Manager' }),
    });
    assert.equal(execRes.status, 200);
    const execData = await execRes.json();
    assert.equal(execData.maintenanceAction.isSimulatedExecution, true);
    assert.equal(execData.outcomeVerification.verificationStatus, 'PENDING');

    // Audit chain remains valid
    const verifyRes = await fetch(`${baseUrl}/api/audit/verify`);
    const verifyData = await verifyRes.json();
    assert.equal(verifyData.verification.isValid, true);

    console.log('✅ Phase 7 compliance-constrained decision optimizer tests passed.');
  } finally {
    pyProc.kill();
    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  }
}

runTests().catch((err) => {
  console.error('❌ Phase 7 test failed:', err);
  process.exit(1);
});

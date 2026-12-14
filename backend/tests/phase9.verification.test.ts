import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawn } from 'node:child_process';

const prismaDir = path.resolve(__dirname, '../prisma');
const sourceDb = path.join(prismaDir, 'dev.db');
const testDbPath = path.join(prismaDir, `phase9-test-${Date.now()}.db`);

fs.copyFileSync(sourceDb, testDbPath);
process.env.DATABASE_URL = `file:${testDbPath}`;
const PY_PORT = 18802;
process.env.INTELLIGENCE_SERVICE_URL = `http://127.0.0.1:${PY_PORT}`;

async function waitForPython(url: string) {
  for (let i = 0; i < 30; i++) {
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

    // 1. Inject gradual bearing degradation on ASM-001 and step 3 ticks (gradual degradation before total breakdown)
    await fetch(`${baseUrl}/api/simulator/inject-fault`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ equipmentId: 'ASM-001', faultType: 'BEARING_DEGRADATION', degradationRate: 0.12 }),
    });
    for (let i = 0; i < 3; i++) {
      await fetch(`${baseUrl}/api/simulator/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'step' }),
      });
    }

    // 2. Run ML inference on ASM-001 -> anomaly & failure prediction
    const mlRes = await fetch(`${baseUrl}/api/ml/predict/ASM-001`, { method: 'POST' });
    assert.equal(mlRes.status, 200);
    const mlData = await mlRes.json();
    assert.equal(mlData.status, 'AVAILABLE');
    assert.equal(mlData.anomaly.isAnomaly, true);

    // 3. Run Production bottleneck analysis
    const prodRes = await fetch(`${baseUrl}/api/production/analysis`);
    assert.equal(prodRes.status, 200);
    const prodData = await prodRes.json();
    assert.equal(prodData.summary.rootBottleneckEquipmentId, 'ASM-001');

    // 4. Run SimPy What-If + Optimizer -> Approve -> Execute Simulated PM
    const simRes = await fetch(`${baseUrl}/api/simulations/what-if`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetEquipmentId: 'ASM-001', horizonHours: 8, replications: 4, seed: 2026 }),
    });
    assert.equal(simRes.status, 201);
    const simData = await simRes.json();
    const recId = simData.recommendation.id;

    await fetch(`${baseUrl}/api/recommendations/${recId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewer: 'Lead Engineer' }),
    });
    const execRes = await fetch(`${baseUrl}/api/recommendations/${recId}/execute-simulated`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ executor: 'Lead Engineer' }),
    });
    assert.equal(execRes.status, 200);
    const execData = await execRes.json();
    const verId = execData.outcomeVerification.id;

    // 5. Step simulator 4 ticks so maintenance finishes (2 ticks) and 2 normal recovery ticks are observed
    for (let i = 0; i < 4; i++) {
      await fetch(`${baseUrl}/api/simulator/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'step' }),
      });
    }

    // 6. Evaluate predicted vs observed outcome -> SUCCESSFUL
    const evalRes = await fetch(`${baseUrl}/api/verifications/${verId}/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ evaluator: 'Verification Suite' }),
    });
    assert.equal(evalRes.status, 200);
    const evalData = await evalRes.json();
    assert.equal(
      evalData.verification.verificationStatus,
      'SUCCESSFUL',
      `Got ${evalData.verification.verificationStatus}: ${evalData.verification.evidenceSummary} | baseline=${evalData.verification.baselineMetricsJson} | predicted=${evalData.verification.predictedMetricsJson} | observed=${evalData.verification.observedMetricsJson}`
    );

    // 7. Grounded AI answers outcome & failure queries using real DB records
    const aiOutcome = await fetch(`${baseUrl}/api/agentic-ai/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Did the recommended maintenance action work?' }),
    });
    const aiOutData = await aiOutcome.json();
    assert(aiOutData.answer.includes('SUCCESSFUL'));

    // 8. Signed audit checkpoint + full chain verification
    const cpRes = await fetch(`${baseUrl}/api/audit/checkpoint`, { method: 'POST' });
    assert.equal(cpRes.status, 201);
    const cpData = await cpRes.json();
    assert(cpData.signature && cpData.signature.length === 64);

    const verifyRes = await fetch(`${baseUrl}/api/audit/verify`);
    const verifyData = await verifyRes.json();
    assert.equal(verifyData.verification.isValid, true);

    console.log('✅ Phase 9 end-to-end outcome verification, grounded AI & signed audit tests passed.');
  } finally {
    pyProc.kill();
    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  }
}

runTests().catch((err) => {
  console.error('❌ Phase 9 test failed:', err);
  process.exit(1);
});

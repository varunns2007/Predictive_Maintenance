import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const prismaDir = path.resolve(__dirname, '../prisma');
const sourceDb = path.join(prismaDir, 'dev.db');
const testDbPath = path.join(prismaDir, `phase4-test-${Date.now()}.db`);

fs.copyFileSync(sourceDb, testDbPath);
process.env.DATABASE_URL = `file:${testDbPath}`;
// Point to an unused port to verify graceful unavailability handling
process.env.INTELLIGENCE_SERVICE_URL = 'http://127.0.0.1:18999';

async function runTests() {
  const { app } = await import('../src/index');
  const { default: prisma } = await import('../src/db/client');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Health endpoint reports unavailable cleanly when Python service is offline
    const healthRes = await fetch(`${baseUrl}/api/ml/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.available, false);
    assert.equal(health.status, 'UNAVAILABLE');

    // 2. Step simulator once to ensure ASM-001 has telemetry, then verify /api/ml/predict returns 503 UNAVAILABLE rather than fake data
    await fetch(`${baseUrl}/api/simulator/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'step' }),
    });

    const predRes = await fetch(`${baseUrl}/api/ml/predict/ASM-001`, { method: 'POST' });
    assert.equal(predRes.status, 503);
    const pred = await predRes.json();
    assert.equal(pred.status, 'UNAVAILABLE');
    assert.equal(pred.sourceType, 'UNAVAILABLE');

    console.log('✅ Phase 4 intelligence unavailability & fallback test passed.');
  } finally {
    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
  }
}

runTests().catch((err) => {
  console.error('❌ Phase 4 test failed:', err);
  process.exit(1);
});

import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

// Copy baseline DB to an isolated regression test DB before importing Prisma/app
const prismaDir = path.resolve(__dirname, '../prisma');
const sourceDb = path.join(prismaDir, 'dev.db');
const fallbackDb = path.join(prismaDir, 'backups', 'dev.db.clauseguard.bak');
const testDbPath = path.join(prismaDir, `regression-test-${Date.now()}.db`);

fs.copyFileSync(fs.existsSync(sourceDb) ? sourceDb : fallbackDb, testDbPath);
process.env.DATABASE_URL = `file:${testDbPath}`;

async function requestJson(baseUrl: string, method: string, route: string, body?: unknown) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function runTests() {
  const { app } = await import('../src/index');
  const { default: prisma } = await import('../src/db/client');
  const { AuditChainService } = await import('../src/services/auditChainService');
  const { calculateAndStoreRisk } = await import('../src/services/riskEngine');

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Health check
    const health = await requestJson(baseUrl, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    // 2. Seeded CRANE-MAX-101 & Digital Passport
    const eqRes = await requestJson(baseUrl, 'GET', '/api/equipment');
    assert.equal(eqRes.status, 200);
    const crane = eqRes.data.find((e: any) => e.equipmentId === 'CRANE-MAX-101');
    assert(crane, 'CRANE-MAX-101 must exist');
    assert.equal(crane.maxLoadLimit, 10000);

    const passportRes = await requestJson(baseUrl, 'GET', '/api/passport/CRANE-MAX-101');
    assert.equal(passportRes.status, 200);
    assert.equal(passportRes.data.passportId, 'PASSPORT-CRANE-2026-MAX101');

    // 3. HITL Clauses
    const clausesRes = await requestJson(baseUrl, 'GET', '/api/clauses');
    assert.equal(clausesRes.status, 200);
    assert(clausesRes.data.success);
    assert(clausesRes.data.clauses.length >= 4);

    // 4. Risk engine calculation
    const riskResult = await calculateAndStoreRisk(crane.id, 'High');
    assert(riskResult.score >= 0 && riskResult.score <= 100);
    assert(riskResult.explainableBreakdown.formula.includes('Severity * 0.35'));

    // 5. Normal telemetry ingestion (no violation)
    const normalTel = await requestJson(baseUrl, 'POST', '/api/telemetry', {
      equipmentId: 'CRANE-MAX-101',
      weight: 8200,
      windSpeed: 20,
      motorTemperature: 64,
    });
    assert.equal(normalTel.status, 201);
    assert.equal(normalTel.data.violations.length, 0);

    // 6. Overload telemetry ingestion (triggers violation + payment hold if pending invoice exists)
    const vendor = await prisma.vendor.findFirst();
    assert(vendor);
    const inv = await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-REG-${Date.now()}`,
        vendorId: vendor.id,
        equipmentId: crane.id,
        amount: 25000,
        status: 'Pending',
        dueDate: new Date(Date.now() + 86400000),
      },
    });

    const overloadTel = await requestJson(baseUrl, 'POST', '/api/telemetry', {
      equipmentId: 'CRANE-MAX-101',
      weight: 11800,
      windSpeed: 24,
    });
    assert.equal(overloadTel.status, 201);
    assert.equal(overloadTel.data.violations.length, 1);
    assert.equal(overloadTel.data.violations[0].type, 'Overload');

    const heldInvoice = await prisma.invoice.findUnique({ where: { id: inv.id } });
    assert.equal(heldInvoice?.status, 'ON_HOLD');

    // 7. Payment adjudication via /api/payments/adjudicate
    const hold = await prisma.paymentHold.findFirst({ where: { invoiceId: inv.id } });
    assert(hold, 'PaymentHold must be created for severe breach');
    const adjRes = await requestJson(baseUrl, 'POST', '/api/payments/adjudicate', {
      holdId: hold.id,
      decision: 'RELEASED',
      justification: 'Regression verification release',
      reviewerId: 'Regression Tester',
    });
    assert.equal(adjRes.status, 200);
    assert.equal(adjRes.data.hold.status, 'Released');

    // 8. Concurrent audit writes must preserve SHA-256 chain integrity
    await Promise.all([
      AuditChainService.createAuditEntry({ equipmentId: crane.id, action: 'REGRESSION_1', sensorValue: '1' }),
      AuditChainService.createAuditEntry({ equipmentId: crane.id, action: 'REGRESSION_2', sensorValue: '2' }),
      AuditChainService.createAuditEntry({ equipmentId: crane.id, action: 'REGRESSION_3', sensorValue: '3' }),
    ]);

    const verifyRes = await requestJson(baseUrl, 'GET', '/api/audit/verify');
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.verification.isValid, true);

    // 9. Grounded AI query
    const aiRes = await requestJson(baseUrl, 'POST', '/api/agentic-ai/query', {
      prompt: 'Show audit chain verification status',
    });
    assert.equal(aiRes.status, 200);
    assert(aiRes.data.answer.includes('VERIFIED INTACT'));

    console.log('✅ All 9 CLAUSEGUARD regression checks passed.');
  } finally {
    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  }
}

runTests().catch((err) => {
  console.error('❌ Regression test failed:', err);
  process.exit(1);
});

import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { ENV } from './config/env';
import prisma from './db/client';
import { login, logout } from './controllers/authController';
import { authenticateJWT, AuthRequest } from './middlewares/authMiddleware';
import { evaluateCompliance } from './services/complianceEngine';
import { processAgenticQuery } from './services/agenticAI';
import { parseContractPDF } from './services/clauseParser';
import { releasePaymentHold } from './services/financeGovernance';
import { generateAuditPDFReport } from './services/reportGenerator';
import { getSimulatorStatus, registerTwinBroadcastHook, startTelemetrySimulator, stopTelemetrySimulator } from './services/telemetrySimulator';
import { setWhatsAppPhoneNumber, getWhatsAppPhoneNumber, sendWhatsAppWarning } from './services/whatsappService';
import { bootstrapManufacturingEnvironment } from './services/manufacturingBootstrap';
import { getMqttStatus, startMqttBridge, stopMqttBridge } from './services/mqttIngestionService';
import { checkIntelligenceHealth, syncModelRegistryMetadata } from './services/intelligenceClient';
import factoryRoutes from './routes/factoryRoutes';
import simulatorRoutes from './routes/simulatorRoutes';
import mlRoutes from './routes/mlRoutes';
import productionRoutes from './routes/productionRoutes';
import simulationRoutes from './routes/simulationRoutes';
import verificationRoutes from './routes/verificationRoutes';
import digitalTwinRoutes from './routes/digitalTwinRoutes';
import multer from 'multer';

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

// Authentication Endpoints (JWT preserved)
app.post('/api/login', login);
app.post('/api/logout', logout);
app.get('/api/auth/me', authenticateJWT, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

// Optional strict auth guard when REQUIRE_AUTH=true
app.use('/api', (req, res, next) => {
  if (!ENV.REQUIRE_AUTH) return next();
  if (['/health', '/login', '/logout'].includes(req.path)) return next();
  return authenticateJWT(req as AuthRequest, res, next);
});

// Comprehensive Health check (used by Render & Docker)
app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const [intelligence, sim] = await Promise.all([
      checkIntelligenceHealth(),
      Promise.resolve(getSimulatorStatus(false)),
    ]);
    res.json({
      status: 'ok',
      service: 'twinsense-unified-gateway',
      database: 'ok',
      intelligence,
      mqtt: getMqttStatus(),
      simulator: { running: sim.running, tick: sim.tick },
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    res.status(503).json({ status: 'error', error: err.message });
  }
});

// GET & POST WhatsApp Settings
app.get('/api/settings/whatsapp', (req, res) => {
  res.json(getWhatsAppPhoneNumber());
});

app.post('/api/settings/whatsapp', async (req, res) => {
  try {
    const { phoneNumber, apiKey, sendTest } = req.body;
    if (phoneNumber) setWhatsAppPhoneNumber(phoneNumber, apiKey);

    if (sendTest) {
      await sendWhatsAppWarning({
        equipmentId: 'CRANE-MAX-101',
        equipmentName: 'Titan Heavy Duty Tower Crane #101',
        violationType: 'OVERLOAD TEST BREACH',
        severity: 'CRITICAL',
        sensorValue: '11,800 kg',
        contractLimit: '10,000 kg (Strictest Limit)',
        strictestSource: 'Rental Agreement Clause 4.1',
        operatorName: 'Carlos Mendez',
        timestamp: new Date().toISOString(),
      });
    }

    res.json({ message: 'WhatsApp configuration updated successfully', ...getWhatsAppPhoneNumber() });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/equipment
app.get('/api/equipment', async (req, res) => {
  try {
    const environment = req.query.environment as string | undefined;
    const where: any = {};
    if (environment) where.environment = environment;

    const equipment = await prisma.equipment.findMany({
      where,
      orderBy: [{ stationOrder: 'asc' }, { equipmentId: 'asc' }],
      include: {
        vendor: true,
        operator: true,
        location: true,
        productionLine: true,
        sensorDefinitions: true,
        digitalTwinState: true,
        extractedClauses: true,
        manufacturerRules: true,
        governmentRules: true,
        telemetries: { orderBy: { timestamp: 'desc' }, take: 1 },
      }
    });
    res.json(equipment);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.use('/api', factoryRoutes);
app.use('/api', simulatorRoutes);
app.use('/api', mlRoutes);
app.use('/api', productionRoutes);
app.use('/api', simulationRoutes);
app.use('/api', verificationRoutes);
app.use('/api', digitalTwinRoutes);

// Serve compiled React SPA in single-container production mode (never intercept /api or /socket.io)
const candidateDistDirs = [
  ENV.FRONTEND_DIST_DIR,
  path.resolve(__dirname, '../public'),
  path.resolve(__dirname, '../../frontend/dist'),
].filter(Boolean);

const frontendDistDir = candidateDistDirs.find((dir) => fs.existsSync(path.join(dir, 'index.html')));

if (frontendDistDir) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      return next();
    }
    return res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
}

// GET /api/passport/:equipmentId
app.get('/api/passport/:equipmentId', async (req, res) => {
  try {
    const { equipmentId } = req.params;
    const equipment = await prisma.equipment.findFirst({
      where: { OR: [{ equipmentId }, { id: equipmentId }] },
      include: {
        vendor: true,
        operator: true,
        location: true,
        contracts: true,
        insurancePolicies: true,
        manufacturerRules: true,
        governmentRules: true,
        extractedClauses: true,
        violations: { orderBy: { timestamp: 'desc' }, take: 10 },
        predictiveAIs: { orderBy: { timestamp: 'desc' }, take: 1 },
        tamperingLogs: { orderBy: { timestamp: 'desc' }, take: 5 },
      }
    });

    if (!equipment) return res.status(404).json({ error: 'Equipment not found' });
    res.json(equipment);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/operators
app.get('/api/operators', async (req, res) => {
  try {
    const operators = await prisma.operator.findMany({
      orderBy: { riskScore: 'desc' },
    });
    res.json(operators);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/predictive/:equipmentId
app.get('/api/predictive/:equipmentId', async (req, res) => {
  try {
    const { equipmentId } = req.params;
    const predictions = await prisma.predictiveAI.findMany({
      where: {
        equipment: { OR: [{ equipmentId }, { id: equipmentId }] }
      },
      orderBy: { timestamp: 'desc' },
      take: 5,
    });
    res.json(predictions);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/telemetry
app.get('/api/telemetry', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const telemetries = await prisma.telemetry.findMany({
      orderBy: { timestamp: 'desc' },
      take: limit,
      include: { equipment: true, operator: true }
    });
    res.json(telemetries);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/telemetry
app.post('/api/telemetry', async (req, res) => {
  try {
    const result = await evaluateCompliance(req.body);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/violations
app.get('/api/violations', async (req, res) => {
  try {
    const violations = await prisma.violation.findMany({
      orderBy: { timestamp: 'desc' },
      take: 100,
      include: { equipment: true, operator: true, clause: true }
    });
    res.json(violations);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/payments
app.get('/api/payments', async (req, res) => {
  try {
    const invoices = await prisma.invoice.findMany({
      include: { vendor: true, equipment: true, paymentHolds: true },
      orderBy: { issueDate: 'desc' }
    });

    const paymentHolds = await prisma.paymentHold.findMany({
      include: { invoice: { include: { vendor: true } }, equipment: true, violation: true },
      orderBy: { frozenAt: 'desc' }
    });

    res.json({ invoices, paymentHolds });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/payments/release
app.post('/api/payments/release', async (req, res) => {
  try {
    const { holdId, reviewer, notes } = req.body;
    const result = await releasePaymentHold(holdId, reviewer || 'Finance Manager', notes);
    res.json({ message: 'Payment hold released successfully', hold: result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/audit-logs
app.get('/api/audit-logs', async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      orderBy: { timestamp: 'desc' },
      take: 100,
      include: { violation: true }
    });
    res.json(logs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/contracts/upload
app.post('/api/contracts/upload', upload.single('contractPdf'), async (req, res) => {
  try {
    const { equipmentId, docType, title, vendorName, simulatedText } = req.body;
    const result = await parseContractPDF({
      equipmentId,
      docType: docType || 'Contract',
      title: title || 'Equipment Lease Contract',
      vendorName: vendorName || 'Titan Heavy Machinery Rentals',
      simulatedText,
    });
    res.status(201).json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

import { getClauses, confirmClause, rejectClause } from './controllers/clauseController';
import { adjudicatePayment, verifyAuditChain } from './controllers/financeController';

// GET & POST Clauses (HITL Workflow)
app.get('/api/clauses', getClauses);
app.post('/api/clauses/:id/confirm', confirmClause);
app.post('/api/clauses/:id/reject', rejectClause);

// POST Payment Adjudication (preserve both route shapes)
app.post('/api/payments/adjudicate', adjudicatePayment);
app.post('/api/payments/:id/adjudicate', adjudicatePayment);

// GET Audit Chain SHA-256 Verification
app.get('/api/audit/verify', verifyAuditChain);

// POST /api/agentic-ai/query
app.post('/api/agentic-ai/query', async (req, res) => {
  try {
    const { prompt } = req.body;
    const response = await processAgenticQuery(prompt);
    res.json(response);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET & POST Reports
app.get('/api/reports', async (req, res) => {
  try {
    const reports = await prisma.report.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(reports);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/reports/generate', async (req, res) => {
  try {
    const { title, type, generatedBy } = req.body;
    const report = await generateAuditPDFReport(title, type, generatedBy);
    res.status(201).json(report);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// GET Notifications
app.get('/api/notifications', async (req, res) => {
  try {
    const notifications = await prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20
    });
    res.json(notifications);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

io.on('connection', (socket) => {
  socket.emit('twin:connected', { status: 'connected', timestamp: new Date().toISOString() });
});

registerTwinBroadcastHook((payload) => {
  io.emit('twin:sync', payload);
});

export { app, httpServer, io };

if (require.main === module) {
  bootstrapManufacturingEnvironment()
    .then(async () => {
      startMqttBridge();
      httpServer.listen(ENV.PORT, ENV.HOST, () => {
        console.log(`⚡ TwinSense Unified Gateway running on http://${ENV.HOST}:${ENV.PORT}`);
        if (frontendDistDir) {
          console.log(`🌐 Serving compiled React SPA from ${frontendDistDir}`);
        }
        if (process.env.DISABLE_SIMULATOR !== 'true') {
          startTelemetrySimulator();
        }
      });

      // Retry syncing model metadata while FastAPI starts up in parallel
      syncModelRegistryMetadata(6).catch(() => undefined);
    })
    .catch((err) => {
      console.error('Failed to bootstrap TwinSense environment:', err);
      process.exit(1);
    });

  const gracefulShutdown = async (signal: string) => {
    console.log(`🛑 Received ${signal}, shutting down TwinSense gracefully...`);
    stopTelemetrySimulator();
    stopMqttBridge();
    io.close();
    httpServer.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
    setTimeout(async () => {
      await prisma.$disconnect();
      process.exit(0);
    }, 5000).unref();
  };

  process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
}

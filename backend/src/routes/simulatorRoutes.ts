import { Router, Request, Response } from 'express';
import {
  controlSimulator,
  getSimulatorStatus,
  injectFault,
  ManufacturingFaultMode,
  stepSimulationTick,
} from '../services/telemetrySimulator';
import { ingestTelemetry } from '../services/telemetryIngestionService';

const router = Router();

// GET /api/simulator/status
router.get('/simulator/status', (req: Request, res: Response) => {
  const includeGroundTruth = req.query.includeGroundTruth === 'true';
  res.json(getSimulatorStatus(includeGroundTruth));
});

// POST /api/simulator/control
router.post('/simulator/control', async (req: Request, res: Response) => {
  try {
    const { action, seed, speedMultiplier } = req.body;
    if (!['start', 'pause', 'reset', 'step'].includes(action)) {
      return res.status(400).json({ error: 'action must be start | pause | reset | step' });
    }
    if (action === 'step') {
      const stepResult = await stepSimulationTick();
      return res.json({ status: getSimulatorStatus(false), stepResult });
    }
    const status = controlSimulator({ action, seed, speedMultiplier });
    return res.json({ status });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/simulator/inject-fault
router.post('/simulator/inject-fault', async (req: Request, res: Response) => {
  try {
    const { equipmentId, faultType, degradationRate } = req.body;
    if (!equipmentId || !faultType) {
      return res.status(400).json({ error: 'equipmentId and faultType are required.' });
    }
    const status = await injectFault(
      equipmentId,
      faultType as ManufacturingFaultMode,
      typeof degradationRate === 'number' ? degradationRate : 0.14
    );
    return res.json({ success: true, status });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/simulator/clear-fault
router.post('/simulator/clear-fault', async (req: Request, res: Response) => {
  try {
    const { equipmentId, mode } = req.body;
    if (!equipmentId) {
      return res.status(400).json({ error: 'equipmentId is required.' });
    }
    const targetMode: ManufacturingFaultMode = mode === 'NORMAL' ? 'NORMAL' : 'MAINTENANCE_RECOVERY';
    const status = await injectFault(equipmentId, targetMode, 0);
    return res.json({ success: true, status });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

// POST /api/telemetry/ingest - Unified physical MQTT / virtual / manual ingestion endpoint
router.post('/telemetry/ingest', async (req: Request, res: Response) => {
  try {
    const result = await ingestTelemetry(req.body);
    return res.status(201).json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

export default router;

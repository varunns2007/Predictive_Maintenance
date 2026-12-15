import { Router, Request, Response } from 'express';
import prisma from '../db/client';
import {
  approveOrRejectRecommendation,
  executeSimulatedRecommendation,
  runWhatIfAndOptimize,
} from '../services/decisionOptimizer';

const router = Router();
let activeSimulations = 0;
const MAX_CONCURRENT_SIMULATIONS = 1;

// POST /api/simulations/what-if - Runs SimPy simulation on immutable snapshot + compliance-gated ranking
router.post('/simulations/what-if', async (req: Request, res: Response) => {
  if (activeSimulations >= MAX_CONCURRENT_SIMULATIONS) {
    return res.status(429).json({
      error: 'A What-If simulation is already running. Please wait a moment and retry.',
    });
  }

  activeSimulations += 1;
  try {
    const {
      lineCode,
      targetEquipmentId,
      horizonHours,
      replications,
      seed,
      weights,
      scenarioParams,
    } = req.body;

    if (!targetEquipmentId) {
      return res.status(400).json({ error: 'targetEquipmentId is required.' });
    }

    const result = await runWhatIfAndOptimize({
      lineCode,
      targetEquipmentId,
      horizonHours,
      replications: Math.min(10, Math.max(1, Number(replications || 5))),
      seed,
      weights,
      scenarioParams,
    });

    if (result.status === 'UNAVAILABLE') {
      return res.status(503).json(result);
    }

    return res.status(201).json(result);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  } finally {
    activeSimulations = Math.max(0, activeSimulations - 1);
  }
});

// GET /api/simulations - List recent simulation runs with scenario results & recommendations
router.get('/simulations', async (_req: Request, res: Response) => {
  try {
    const runs = await prisma.simulationRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        scenarios: { orderBy: [{ isCompliant: 'desc' }, { rank: 'asc' }] },
        recommendations: true,
      },
    });
    res.json(runs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/recommendations
router.get('/recommendations', async (_req: Request, res: Response) => {
  try {
    const recs = await prisma.recommendation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        equipment: { select: { equipmentId: true, name: true } },
        scenarioResult: true,
        maintenanceActions: { include: { outcomeVerification: true } },
      },
    });
    res.json(recs);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/recommendations/:id/approve
router.post('/recommendations/:id/approve', async (req: Request, res: Response) => {
  try {
    const { reviewer } = req.body;
    const updated = await approveOrRejectRecommendation(req.params.id, 'APPROVED', reviewer || 'Operations Manager');
    res.json({ success: true, recommendation: updated });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/recommendations/:id/reject
router.post('/recommendations/:id/reject', async (req: Request, res: Response) => {
  try {
    const { reviewer } = req.body;
    const updated = await approveOrRejectRecommendation(req.params.id, 'REJECTED', reviewer || 'Operations Manager');
    res.json({ success: true, recommendation: updated });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/recommendations/:id/execute-simulated
router.post('/recommendations/:id/execute-simulated', async (req: Request, res: Response) => {
  try {
    const { executor } = req.body;
    const result = await executeSimulatedRecommendation(req.params.id, executor || 'TwinSense Operator');
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;

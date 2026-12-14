import { Router, Request, Response } from 'express';
import prisma from '../db/client';
import { getMqttStatus } from '../services/mqttIngestionService';

const router = Router();

// GET /api/digital-twins - Live synchronized digital twin states separated from hypothetical simulations
router.get('/digital-twins', async (req: Request, res: Response) => {
  try {
    const environment = (req.query.environment as string) || undefined;
    const where: any = {};
    if (environment) where.environment = environment;

    const twins = await prisma.digitalTwinState.findMany({
      where,
      include: {
        equipment: {
          include: {
            sensorDefinitions: true,
            predictionRecords: { orderBy: { timestamp: 'desc' }, take: 5 },
            extractedClauses: { where: { status: 'confirmed' } },
          },
        },
      },
      orderBy: [{ environment: 'desc' }, { equipment: { stationOrder: 'asc' } }],
    });

    const dependencies = await prisma.machineDependency.findMany({
      include: {
        upstreamEquipment: { select: { equipmentId: true, name: true } },
        downstreamEquipment: { select: { equipmentId: true, name: true } },
      },
    });

    res.json({
      isLiveTwin: true,
      twins: twins.map((t) => ({
        ...t,
        latestTelemetry: t.latestTelemetryJson ? JSON.parse(t.latestTelemetryJson) : {},
        complianceConstraints: t.complianceConstraintsJson ? JSON.parse(t.complianceConstraintsJson) : {},
        dependencies: t.dependenciesJson ? JSON.parse(t.dependenciesJson) : {},
      })),
      dependencies,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/digital-twins/:equipmentId
router.get('/digital-twins/:equipmentId', async (req: Request, res: Response) => {
  try {
    const { equipmentId } = req.params;
    const eq = await prisma.equipment.findFirst({
      where: { OR: [{ equipmentId }, { id: equipmentId }] },
      include: {
        digitalTwinState: true,
        sensorDefinitions: true,
        extractedClauses: true,
        predictionRecords: { orderBy: { timestamp: 'desc' }, take: 10 },
        telemetries: { orderBy: { timestamp: 'desc' }, take: 25 },
        maintenanceActions: { orderBy: { createdAt: 'desc' }, take: 5, include: { outcomeVerification: true } },
      },
    });
    if (!eq) return res.status(404).json({ error: 'Equipment not found' });
    res.json(eq);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/iot/mqtt/status
router.get('/iot/mqtt/status', (_req: Request, res: Response) => {
  res.json(getMqttStatus());
});

export default router;

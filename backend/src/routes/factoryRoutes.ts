import { Router, Request, Response } from 'express';
import prisma from '../db/client';
import { bootstrapManufacturingEnvironment } from '../services/manufacturingBootstrap';

const router = Router();

// GET /api/environments - Lists industrial environments (manufacturing default + heavy-equipment governance)
router.get('/environments', async (_req: Request, res: Response) => {
  try {
    const factories = await prisma.factory.findMany({
      include: {
        productionLines: {
          include: {
            equipments: { orderBy: { stationOrder: 'asc' } },
          },
        },
      },
    });
    const heavyAssets = await prisma.equipment.findMany({
      where: { environment: 'heavy-equipment' },
    });

    res.json({
      defaultEnvironment: 'manufacturing',
      environments: [
        {
          key: 'manufacturing',
          label: 'Smart Manufacturing Factory',
          description: 'Serial 3-station industrial line (CNC-001 -> ASM-001 -> PKG-001) with predictive maintenance, bottleneck detection, and what-if simulation.',
          factories,
        },
        {
          key: 'heavy-equipment',
          label: 'Heavy Equipment Governance',
          description: 'Tower Crane (CRANE-MAX-101) contract compliance, load-radius envelope checks, and financial payment holds.',
          assets: heavyAssets,
        },
      ],
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/factories - Returns factory hierarchy, lines, ordered machines, dependencies, and sensor definitions
router.get('/factories', async (_req: Request, res: Response) => {
  try {
    const factories = await prisma.factory.findMany({
      include: {
        productionLines: {
          include: {
            equipments: {
              orderBy: { stationOrder: 'asc' },
              include: {
                sensorDefinitions: true,
                digitalTwinState: true,
                telemetries: { orderBy: { timestamp: 'desc' }, take: 1 },
              },
            },
            dependencies: {
              include: {
                upstreamEquipment: { select: { id: true, equipmentId: true, name: true } },
                downstreamEquipment: { select: { id: true, equipmentId: true, name: true } },
              },
            },
          },
        },
      },
    });
    res.json(factories);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/equipment/registry - Extensible equipment registry with sensor definitions, constraints, maintenance specs, and ML compatibility
router.get('/equipment/registry', async (req: Request, res: Response) => {
  try {
    const environment = req.query.environment as string | undefined;
    const where: any = {};
    if (environment) where.environment = environment;

    const equipments = await prisma.equipment.findMany({
      where,
      orderBy: [{ environment: 'desc' }, { stationOrder: 'asc' }, { equipmentId: 'asc' }],
      include: {
        sensorDefinitions: true,
        digitalTwinState: true,
        productionLine: true,
        extractedClauses: true,
      },
    });

    const registry = equipments.map((eq) => ({
      id: eq.id,
      equipmentId: eq.equipmentId,
      name: eq.name,
      type: eq.type,
      industry: eq.industry,
      environment: eq.environment,
      status: eq.status,
      stationOrder: eq.stationOrder,
      nominalCapacityPerHour: eq.nominalCapacityPerHour,
      nominalCycleTimeSec: eq.nominalCycleTimeSec,
      bufferCapacity: eq.bufferCapacity,
      healthScore: eq.healthScore,
      complianceScore: eq.complianceScore,
      currentRisk: eq.currentRisk,
      maintenanceCostUsd: eq.maintenanceCostUsd,
      maintenanceDurationMins: eq.maintenanceDurationMins,
      compatibleModelTypes: eq.compatibleModelTypes ? JSON.parse(eq.compatibleModelTypes) : [],
      operatingConstraints: eq.operatingConstraintsJson ? JSON.parse(eq.operatingConstraintsJson) : {},
      maintenanceSpec: eq.maintenanceSpecJson ? JSON.parse(eq.maintenanceSpecJson) : {},
      alternativeResourceIds: eq.alternativeResourceIds ? JSON.parse(eq.alternativeResourceIds) : [],
      sensorDefinitions: eq.sensorDefinitions,
      digitalTwinState: eq.digitalTwinState,
    }));

    res.json(registry);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/equipment/registry - Register new extensible equipment asset with sensor definitions
router.post('/equipment/registry', async (req: Request, res: Response) => {
  try {
    const {
      equipmentId,
      name,
      type,
      industry,
      environment = 'manufacturing',
      manufacturer = 'Generic Industrial OEM',
      model = 'Series-X',
      productionLineId,
      stationOrder,
      nominalCapacityPerHour = 100,
      nominalCycleTimeSec = 36,
      bufferCapacity = 15,
      compatibleModelTypes = ['isolation_forest'],
      operatingConstraints = {},
      maintenanceSpec = {},
      sensorDefinitions = [],
    } = req.body;

    if (!equipmentId || !name || !type) {
      return res.status(400).json({ error: 'equipmentId, name, and type are required.' });
    }

    const created = await prisma.equipment.create({
      data: {
        equipmentId,
        name,
        type,
        industry: industry || 'Smart Manufacturing & Industrial Automation',
        environment,
        manufacturer,
        model,
        productionLineId: productionLineId || undefined,
        stationOrder: stationOrder ?? undefined,
        nominalCapacityPerHour,
        nominalCycleTimeSec,
        bufferCapacity,
        compatibleModelTypes: JSON.stringify(compatibleModelTypes),
        operatingConstraintsJson: JSON.stringify(operatingConstraints),
        maintenanceSpecJson: JSON.stringify(maintenanceSpec),
        alternativeResourceIds: JSON.stringify([]),
      },
    });

    for (const s of sensorDefinitions) {
      await prisma.sensorDefinition.create({
        data: {
          equipmentId: created.id,
          metricKey: s.metricKey,
          label: s.label || s.metricKey,
          unit: s.unit || '',
          minNormal: s.minNormal,
          maxNormal: s.maxNormal,
          warningHigh: s.warningHigh,
          criticalHigh: s.criticalHigh,
          warningLow: s.warningLow,
          criticalLow: s.criticalLow,
          sourceType: s.sourceType || 'VIRTUAL_SIM',
        },
      });
    }

    await prisma.digitalTwinState.create({
      data: {
        equipmentId: created.id,
        environment,
        operatingStatus: 'NORMAL',
        healthScore: created.healthScore,
        complianceScore: created.complianceScore,
        governanceRiskScore: created.currentRisk,
        effectiveCapacityPerHour: nominalCapacityPerHour,
        nominalCapacityPerHour,
        currentCycleTimeSec: nominalCycleTimeSec,
        dataSource: 'VIRTUAL_SIM',
      },
    });

    res.status(201).json(created);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/factories/bootstrap - Idempotent seed/sync for manufacturing environment
router.post('/factories/bootstrap', async (_req: Request, res: Response) => {
  try {
    const result = await bootstrapManufacturingEnvironment();
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

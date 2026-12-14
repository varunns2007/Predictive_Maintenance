import { Router, Request, Response } from 'express';
import prisma from '../db/client';
import { callIntelligenceEndpoint } from '../services/intelligenceClient';
import { AuditChainService } from '../services/auditChainService';

const router = Router();

export async function runProductionLineAnalysis(lineCode = 'LINE-A-01', persistMetrics = true) {
  const line = await prisma.productionLine.findUnique({
    where: { code: lineCode },
    include: {
      equipments: {
        orderBy: { stationOrder: 'asc' },
        include: { digitalTwinState: true },
      },
      dependencies: {
        include: {
          upstreamEquipment: { select: { equipmentId: true } },
          downstreamEquipment: { select: { equipmentId: true } },
        },
      },
    },
  });

  if (!line) throw new Error(`Production line ${lineCode} not found`);

  const machinesPayload = line.equipments.map((eq) => ({
    equipmentId: eq.equipmentId,
    name: eq.name,
    stationOrder: eq.stationOrder,
    nominalCapacityPerHour: eq.nominalCapacityPerHour ?? 100,
    nominalCycleTimeSec: eq.nominalCycleTimeSec ?? 36,
    currentCycleTimeSec: eq.digitalTwinState?.currentCycleTimeSec || eq.nominalCycleTimeSec || 36,
    operatingStatus: eq.digitalTwinState?.operatingStatus || eq.status.toUpperCase(),
    queueSize: eq.digitalTwinState?.queueSize ?? eq.currentQueueSize,
    predictedFailureProb: eq.digitalTwinState?.predictedFailureProb ?? 0,
    maintenanceDurationMins: eq.maintenanceDurationMins,
  }));

  const depsPayload = line.dependencies.map((d) => ({
    upstreamEquipmentId: d.upstreamEquipment.equipmentId,
    downstreamEquipmentId: d.downstreamEquipment.equipmentId,
    dependencyType: d.dependencyType,
    bufferCapacity: d.bufferCapacity,
    currentWip: d.currentWip,
    isCriticalPath: d.isCriticalPath,
  }));

  const res = await callIntelligenceEndpoint('/production/analyze', {
    machines: machinesPayload,
    dependencies: depsPayload,
    windowSeconds: 3600,
    qualityRatio: 0.985,
  });

  if (!res.ok) {
    return {
      status: 'UNAVAILABLE' as const,
      sourceType: 'UNAVAILABLE' as const,
      reason: res.error,
      lineCode: line.code,
    };
  }

  const analysis = res.data;

  if (persistMetrics) {
    const rootCode = analysis.summary.rootBottleneckEquipmentId;

    for (const m of analysis.machines) {
      const eq = line.equipments.find((e) => e.equipmentId === m.equipmentId);
      if (!eq) continue;

      await prisma.digitalTwinState.updateMany({
        where: { equipmentId: eq.id },
        data: {
          isBottleneck: Boolean(m.isRootConstraint),
          bottleneckReason: m.isRootConstraint ? analysis.summary.rootBottleneckReason : null,
          lastSyncAt: new Date(),
        },
      });

      await prisma.productionMetric.create({
        data: {
          productionLineId: line.id,
          equipmentId: eq.id,
          throughputPerHour: analysis.summary.actualThroughputPerHour,
          nominalThroughputPerHour: m.nominalCapacityPerHour,
          cycleTimeSec: m.actualCycleTimeSec,
          utilizationPct: m.utilizationPct,
          queueLength: m.queueLength,
          wip: analysis.summary.totalWip,
          blockingDurationSec: m.blockingDurationSec,
          starvationDurationSec: m.starvationDurationSec,
          downtimeSec: m.downtimeSec,
          productionLossUnits: analysis.summary.productionLossUnits,
          oeePct: m.oeePct,
          bottleneckEquipmentCode: rootCode,
          isRootConstraint: Boolean(m.isRootConstraint),
          affectedUpstreamJson: JSON.stringify(analysis.summary.affectedUpstream),
          affectedDownstreamJson: JSON.stringify(analysis.summary.affectedDownstream),
        },
      });
    }

    const rootEq = line.equipments.find((e) => e.equipmentId === rootCode);
    await AuditChainService.createAuditEntry({
      equipmentId: rootEq?.id,
      environment: 'manufacturing',
      action: 'PRODUCTION_IMPACT_ASSESSED',
      ruleViolated: `Root Constraint: ${rootCode}`,
      sensorValue: `throughput=${analysis.summary.actualThroughputPerHour} u/hr, loss=${analysis.summary.productionLossUnits} u`,
      operator: 'NetworkX Production Intelligence Engine',
      detailsJson: JSON.stringify(analysis.summary),
    });
  }

  return {
    status: 'AVAILABLE' as const,
    sourceType: 'MODEL_DERIVED' as const,
    lineCode: line.code,
    lineName: line.name,
    ...analysis,
  };
}

// GET /api/production/analysis
router.get('/production/analysis', async (req: Request, res: Response) => {
  try {
    const lineCode = (req.query.lineCode as string) || 'LINE-A-01';
    const persist = req.query.persist !== 'false';
    const result = await runProductionLineAnalysis(lineCode, persist);
    if (result.status === 'UNAVAILABLE') {
      return res.status(503).json(result);
    }
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/production/metrics
router.get('/production/metrics', async (req: Request, res: Response) => {
  try {
    const limit = parseInt((req.query.limit as string) || '30', 10);
    const metrics = await prisma.productionMetric.findMany({
      orderBy: { timestamp: 'desc' },
      take: limit,
      include: { equipment: { select: { equipmentId: true, name: true } } },
    });
    res.json(metrics);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

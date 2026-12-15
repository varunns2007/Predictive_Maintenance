import { Router, Request, Response } from 'express';
import prisma from '../db/client';
import {
  callIntelligenceEndpoint,
  checkIntelligenceHealth,
  syncModelRegistryMetadata,
} from '../services/intelligenceClient';
import { AuditChainService } from '../services/auditChainService';

const router = Router();

// GET /api/ml/health
router.get('/ml/health', async (_req: Request, res: Response) => {
  const health = await checkIntelligenceHealth();
  res.json(health);
});

// GET /api/ml/models
router.get('/ml/models', async (_req: Request, res: Response) => {
  await syncModelRegistryMetadata();
  const models = await prisma.modelMetadata.findMany({ orderBy: { trainedAt: 'desc' } });
  const parsed = models.map((m) => ({
    ...m,
    featureSchema: JSON.parse(m.featureSchemaJson),
    metrics: JSON.parse(m.metricsJson),
    supportedEquipmentTypes: JSON.parse(m.supportedEquipmentTypesJson),
  }));
  res.json(parsed);
});

// POST /api/ml/predict/:equipmentId - Live ML prediction & SHAP explanation stored to PredictionRecord & DigitalTwinState
router.post('/ml/predict/:equipmentId', async (req: Request, res: Response) => {
  try {
    const { equipmentId } = req.params;
    const equipment = await prisma.equipment.findFirst({
      where: { OR: [{ equipmentId }, { id: equipmentId }] },
      include: {
        telemetries: { orderBy: { timestamp: 'desc' }, take: 8 },
      },
    });
    if (!equipment) return res.status(404).json({ error: `Equipment ${equipmentId} not found` });

    const recent = [...equipment.telemetries].reverse();
    const latest = recent[recent.length - 1];
    if (!latest) {
      return res.json({
        status: 'UNAVAILABLE',
        sourceType: 'UNAVAILABLE',
        reason: 'No telemetry records available yet for inference.',
      });
    }

    const telemetryObj = {
      temperature: latest.motorTemperature,
      vibration: latest.vibration,
      rpm: latest.rpm,
      torque: latest.torque,
      toolWear: latest.toolWear,
      motorCurrent: latest.motorCurrent,
      weight: latest.weight,
      windSpeed: latest.windSpeed,
    };

    const historyArr = recent.map((t) => ({
      temperature: t.motorTemperature,
      vibration: t.vibration,
      rpm: t.rpm,
      torque: t.torque,
      toolWear: t.toolWear,
      motorCurrent: t.motorCurrent,
    }));

    const mlRes = await callIntelligenceEndpoint('/ml/analyze-machine', {
      equipmentId: equipment.equipmentId,
      equipmentType: equipment.type,
      telemetry: telemetryObj,
      history: historyArr,
    }, 45000);

    if (!mlRes.ok) {
      return res.status(503).json({
        status: 'UNAVAILABLE',
        sourceType: 'UNAVAILABLE',
        equipmentId: equipment.equipmentId,
        reason: mlRes.error,
      });
    }

    const analysis = mlRes.data;
    const isUnavailable = analysis.status === 'UNAVAILABLE';
    const failureProb = isUnavailable ? null : analysis.classification?.failureProbability ?? null;
    const anomalyScore = isUnavailable ? null : analysis.anomaly?.anomalyScore ?? null;
    const isAnomaly = isUnavailable ? false : Boolean(analysis.anomaly?.isAnomaly);
    const predictedType = isUnavailable
      ? null
      : (analysis.classification?.predictedClass !== 'No Failure'
          ? analysis.classification?.predictedClass
          : analysis.classification?.topFaultCandidate);

    const modelVersion = isUnavailable
      ? 'UNAVAILABLE'
      : `${analysis.classification?.modelName || 'rf'}@${analysis.classification?.modelVersion || '1.0.0'}`;

    const record = await prisma.predictionRecord.create({
      data: {
        equipmentId: equipment.id,
        modelVersion,
        status: isUnavailable ? 'UNAVAILABLE' : 'AVAILABLE',
        sourceType: isUnavailable ? 'UNAVAILABLE' : 'MODEL_DERIVED',
        anomalyScore,
        isAnomaly,
        failureProbability: failureProb,
        predictedFailureType: predictedType,
        confidence: failureProb !== null ? parseFloat((1 - Math.abs(0.5 - failureProb) * 0.25).toFixed(3)) : null,
        uncertaintyNote: isUnavailable ? analysis.reason : analysis.classification?.uncertaintyNote,
        featureContributionsJson: JSON.stringify({
          shap: analysis.classification?.shapContributions || [],
          deviations: analysis.anomaly?.featureDeviations || [],
          bearing: analysis.classification?.bearingDiagnostics || null,
        }),
        explainabilitySummary: isUnavailable
          ? analysis.reason
          : analysis.horizon?.horizonSummary || 'Model-derived classification & SHAP attribution',
        horizonSummary: isUnavailable ? null : analysis.horizon?.horizonSummary,
      },
    });

    if (!isUnavailable && failureProb !== null) {
      await prisma.digitalTwinState.updateMany({
        where: { equipmentId: equipment.id },
        data: {
          predictedFailureProb: failureProb,
          lastSyncAt: new Date(),
        },
      });

      await AuditChainService.createAuditEntry({
        equipmentId: equipment.id,
        environment: equipment.environment,
        action: 'AI_PREDICTION_RECORDED',
        ruleViolated: isAnomaly ? 'Anomaly Detected' : 'Normal Prediction Cycle',
        sensorValue: `failProb=${(failureProb * 100).toFixed(1)}%, anomalyScore=${anomalyScore}`,
        operator: modelVersion,
        detailsJson: JSON.stringify({
          predictionId: record.id,
          predictedType,
          isAnomaly,
        }),
      });
    }

    return res.json({
      ...analysis,
      predictionRecord: record,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/ml/predictions/:equipmentId
router.get('/ml/predictions/:equipmentId', async (req: Request, res: Response) => {
  try {
    const { equipmentId } = req.params;
    const eq = await prisma.equipment.findFirst({
      where: { OR: [{ equipmentId }, { id: equipmentId }] },
    });
    if (!eq) return res.status(404).json({ error: 'Equipment not found' });

    const records = await prisma.predictionRecord.findMany({
      where: { equipmentId: eq.id },
      orderBy: { timestamp: 'desc' },
      take: 20,
    });
    return res.json(records);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;

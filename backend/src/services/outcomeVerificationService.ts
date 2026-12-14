import prisma from '../db/client';
import { AuditChainService } from './auditChainService';

export async function verifyMaintenanceOutcome(verificationId: string, evaluator = 'Outcome Verification Engine') {
  const verification = await prisma.outcomeVerification.findUnique({
    where: { id: verificationId },
    include: {
      maintenanceAction: true,
      equipment: {
        include: {
          digitalTwinState: true,
          telemetries: { orderBy: { timestamp: 'desc' }, take: 5 },
        },
      },
    },
  });

  if (!verification) throw new Error(`OutcomeVerification ${verificationId} not found`);

  const baseline = JSON.parse(verification.baselineMetricsJson);
  const predicted = JSON.parse(verification.predictedMetricsJson);
  const twin = verification.equipment.digitalTwinState;

  // Count post-action non-maintenance telemetry observations to avoid declaring success prematurely
  const postActionTelemetries = verification.equipment.telemetries.filter(
    (t) => new Date(t.timestamp).getTime() >= new Date(verification.createdAt).getTime() && t.operatingStatus !== 'MAINTENANCE'
  );

  if (postActionTelemetries.length < 2 && twin?.operatingStatus === 'MAINTENANCE') {
    const updated = await prisma.outcomeVerification.update({
      where: { id: verification.id },
      data: {
        verificationStatus: 'INCONCLUSIVE',
        evidenceSummary: `Insufficient post-recovery evidence (${postActionTelemetries.length} post-maintenance telemetry samples; maintenance still in progress).`,
      },
    });
    return updated;
  }

  const observedThroughput = twin?.effectiveCapacityPerHour ?? 0;
  const observedHealth = verification.equipment.healthScore;
  const observedRisk = verification.equipment.currentRisk;
  const observedStatus = twin?.operatingStatus || verification.equipment.status;

  const latestTel = postActionTelemetries[0] || verification.equipment.telemetries[0];
  const observedMetrics = {
    observedThroughputPerHour: observedThroughput,
    observedHealthScore: observedHealth,
    observedRiskScore: observedRisk,
    observedOperatingStatus: observedStatus,
    observedTemperature: latestTel?.motorTemperature ?? null,
    observedVibration: latestTel?.vibration ?? null,
    postActionSampleCount: postActionTelemetries.length,
  };

  let status: 'SUCCESSFUL' | 'UNSUCCESSFUL' | 'INCONCLUSIVE' = 'INCONCLUSIVE';
  let evidenceSummary = '';

  const expectedThroughput = Number(predicted.expectedThroughputPerHour || 0);
  const toleranceFactor = 1 - verification.tolerancePct / 100.0;
  const baselineThroughput = Number(baseline.effectiveCapacityPerHour || 0);

  if (postActionTelemetries.length === 0) {
    status = 'INCONCLUSIVE';
    evidenceSummary = 'No post-action telemetry samples captured yet within observation window.';
  } else if (
    observedStatus === 'NORMAL' &&
    observedHealth >= Math.max(80, Number(baseline.healthScore || 0)) &&
    observedThroughput >= expectedThroughput * toleranceFactor
  ) {
    status = 'SUCCESSFUL';
    evidenceSummary = `Verified SUCCESSFUL: ${verification.equipment.equipmentId} recovered to ${observedStatus} (Health ${baseline.healthScore}% -> ${observedHealth}%, Throughput ${baselineThroughput} -> ${observedThroughput} u/hr vs predicted ${expectedThroughput} u/hr within ${verification.tolerancePct}% tolerance).`;
  } else if (observedStatus === 'CRITICAL' || observedStatus === 'BREAKDOWN' || observedHealth < Number(baseline.healthScore || 0)) {
    status = 'UNSUCCESSFUL';
    evidenceSummary = `Verified UNSUCCESSFUL: ${verification.equipment.equipmentId} remains in ${observedStatus} (Health ${observedHealth}%, Throughput ${observedThroughput} u/hr < expected ${expectedThroughput} u/hr).`;
  } else {
    status = 'INCONCLUSIVE';
    evidenceSummary = `INCONCLUSIVE: Partial recovery observed (${observedStatus}, Health ${observedHealth}%, Throughput ${observedThroughput} u/hr vs predicted ${expectedThroughput} u/hr). Continue monitoring.`;
  }

  // Mark MaintenanceAction completed if verification concluded
  if (status === 'SUCCESSFUL' || status === 'UNSUCCESSFUL') {
    await prisma.maintenanceAction.update({
      where: { id: verification.maintenanceActionId },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });
  }

  const updated = await prisma.outcomeVerification.update({
    where: { id: verification.id },
    data: {
      observedMetricsJson: JSON.stringify(observedMetrics),
      verificationStatus: status,
      evidenceSummary,
      verifiedAt: new Date(),
    },
  });

  await AuditChainService.createAuditEntry({
    equipmentId: verification.equipmentId,
    environment: verification.equipment.environment,
    action: 'OUTCOME_VERIFIED',
    ruleViolated: `Verification Status: ${status}`,
    sensorValue: `throughput=${observedThroughput} u/hr, health=${observedHealth}%`,
    operator: evaluator,
    detailsJson: JSON.stringify({
      verificationId: verification.id,
      maintenanceActionId: verification.maintenanceActionId,
      baseline,
      predicted,
      observedMetrics,
      verificationStatus: status,
    }),
  });

  return updated;
}

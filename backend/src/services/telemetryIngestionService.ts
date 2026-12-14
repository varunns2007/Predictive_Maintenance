import prisma from '../db/client';
import { evaluateCompliance, TelemetryPayload } from './complianceEngine';
import { AuditChainService } from './auditChainService';

export interface IngestedTelemetryResult {
  telemetry: any;
  violations: any[];
  staleDetected: boolean;
  validationWarnings: string[];
  twinState: any;
}

/**
 * Unified telemetry ingestion pipeline for both virtual simulated streams
 * and physical ESP32/MQTT sensors.
 */
export async function ingestTelemetry(payload: TelemetryPayload): Promise<IngestedTelemetryResult> {
  const equipment = await prisma.equipment.findFirst({
    where: {
      OR: [{ equipmentId: payload.equipmentId }, { id: payload.equipmentId }],
    },
    include: {
      sensorDefinitions: true,
      digitalTwinState: true,
      extractedClauses: { where: { status: 'confirmed' } },
    },
  });

  if (!equipment) {
    throw new Error(`Equipment ${payload.equipmentId} not found in registry.`);
  }

  const validationWarnings: string[] = [];
  let staleDetected = Boolean(payload.isStale);

  // Stale reading detection based on incoming timestamp age (> 60s) or sensorHealth < 50
  if (payload.timestamp) {
    const ageMs = Date.now() - new Date(payload.timestamp).getTime();
    if (ageMs > 60_000) {
      staleDetected = true;
      validationWarnings.push(`Stale telemetry detected (${Math.round(ageMs / 1000)}s old).`);
    }
  }
  if (typeof payload.sensorHealth === 'number' && payload.sensorHealth < 50) {
    staleDetected = true;
    validationWarnings.push(`Degraded sensor health (${payload.sensorHealth}%) flagged as unreliable.`);
  }

  // Validate numeric metrics against registered SensorDefinitions
  const numericPayload = payload as Record<string, any>;
  for (const def of equipment.sensorDefinitions) {
    const val = numericPayload[def.metricKey];
    if (typeof val === 'number') {
      if (Number.isNaN(val) || !Number.isFinite(val)) {
        throw new Error(`Invalid non-finite sensor reading for ${def.metricKey} (${def.unit})`);
      }
      if (def.criticalHigh !== null && def.criticalHigh !== undefined && val >= def.criticalHigh) {
        validationWarnings.push(`${def.label} (${val} ${def.unit}) reached critical threshold (${def.criticalHigh} ${def.unit}).`);
      } else if (def.warningHigh !== null && def.warningHigh !== undefined && val >= def.warningHigh) {
        validationWarnings.push(`${def.label} (${val} ${def.unit}) reached warning threshold (${def.warningHigh} ${def.unit}).`);
      }
      if (def.criticalLow !== null && def.criticalLow !== undefined && val <= def.criticalLow) {
        validationWarnings.push(`${def.label} (${val} ${def.unit}) dropped below critical low (${def.criticalLow} ${def.unit}).`);
      }
    }
  }

  // Evaluate compliance & persist telemetry record
  const complianceResult = await evaluateCompliance({
    ...payload,
    equipmentId: equipment.id,
    environment: payload.environment || equipment.environment,
    dataSource: payload.dataSource || 'VIRTUAL_SIM',
    isStale: staleDetected,
  });

  // Compute health score strictly from machine operating state & sensor degradation (distinct from compliance/governance)
  let healthScore = equipment.healthScore;
  if (equipment.environment === 'manufacturing') {
    const temp = payload.temperature ?? payload.motorTemperature ?? 45;
    const vib = payload.vibration ?? 1.5;
    const wear = payload.toolWear ?? 40;
    const tempPenalty = Math.max(0, (temp - 62) * 1.4);
    const vibPenalty = Math.max(0, (vib - 2.6) * 10.5);
    const wearPenalty = Math.max(0, (wear - 140) * 0.28);
    const statusPenalty =
      payload.operatingStatus === 'BREAKDOWN'
        ? 60
        : payload.operatingStatus === 'CRITICAL'
        ? 25
        : payload.operatingStatus === 'WARNING'
        ? 10
        : 0;
    healthScore = Math.max(5, Math.min(100, parseFloat((100 - tempPenalty - vibPenalty - wearPenalty - statusPenalty).toFixed(1))));
  }

  const nominalCap = equipment.nominalCapacityPerHour || 0;
  const actualCycle = payload.cycleTimeSec || equipment.nominalCycleTimeSec || 0;
  const effectiveCapacity =
    payload.operatingStatus === 'BREAKDOWN' || payload.operatingStatus === 'MAINTENANCE' || payload.operatingStatus === 'BLOCKED' || payload.operatingStatus === 'STARVED'
      ? 0
      : actualCycle > 0
      ? parseFloat((3600 / actualCycle).toFixed(1))
      : nominalCap;

  const operatingStatus =
    payload.operatingStatus ||
    (complianceResult.violations.some((v: any) => v.severity === 'Critical')
      ? 'CRITICAL'
      : complianceResult.violations.length > 0 || validationWarnings.length > 0
      ? 'WARNING'
      : 'NORMAL');

  // Update equipment currentQueueSize and healthScore
  const updatedEquipment = await prisma.equipment.update({
    where: { id: equipment.id },
    data: {
      healthScore,
      currentQueueSize: payload.queueSize ?? equipment.currentQueueSize,
    },
  });

  // Synchronize Digital Twin State
  const latestTelemetrySnapshot = {
    temperature: payload.temperature ?? payload.motorTemperature ?? null,
    vibration: payload.vibration ?? null,
    rpm: payload.rpm ?? null,
    torque: payload.torque ?? null,
    toolWear: payload.toolWear ?? null,
    motorCurrent: payload.motorCurrent ?? null,
    cycleTimeSec: actualCycle || null,
    productionCount: payload.productionCount ?? null,
    queueSize: payload.queueSize ?? updatedEquipment.currentQueueSize,
    energyKwh: payload.energyKwh ?? null,
    weight: payload.weight ?? null,
    windSpeed: payload.windSpeed ?? null,
    workingRadius: payload.workingRadius ?? null,
    engineHours: payload.engineHours ?? null,
    sensorHealth: payload.sensorHealth ?? 99.5,
    isStale: staleDetected,
  };

  const prevVersion = equipment.digitalTwinState?.version || 0;
  const twinState = await prisma.digitalTwinState.upsert({
    where: { equipmentId: equipment.id },
    update: {
      environment: equipment.environment,
      operatingStatus,
      healthScore,
      complianceScore: complianceResult.complianceScorePct,
      governanceRiskScore: complianceResult.overallRisk,
      effectiveCapacityPerHour: effectiveCapacity,
      nominalCapacityPerHour: nominalCap,
      currentCycleTimeSec: actualCycle,
      queueSize: payload.queueSize ?? updatedEquipment.currentQueueSize,
      wipCount: payload.queueSize ?? updatedEquipment.currentQueueSize,
      latestTelemetryJson: JSON.stringify(latestTelemetrySnapshot),
      dataSource: payload.dataSource || 'VIRTUAL_SIM',
      simulationClock: payload.simulationClockIso || new Date().toISOString(),
      lastSyncAt: new Date(),
      version: prevVersion + 1,
    },
    create: {
      equipmentId: equipment.id,
      environment: equipment.environment,
      operatingStatus,
      healthScore,
      complianceScore: complianceResult.complianceScorePct,
      governanceRiskScore: complianceResult.overallRisk,
      effectiveCapacityPerHour: effectiveCapacity,
      nominalCapacityPerHour: nominalCap,
      currentCycleTimeSec: actualCycle,
      queueSize: payload.queueSize ?? updatedEquipment.currentQueueSize,
      wipCount: payload.queueSize ?? updatedEquipment.currentQueueSize,
      latestTelemetryJson: JSON.stringify(latestTelemetrySnapshot),
      dataSource: payload.dataSource || 'VIRTUAL_SIM',
      simulationClock: payload.simulationClockIso || new Date().toISOString(),
      lastSyncAt: new Date(),
      version: 1,
    },
  });

  if (staleDetected) {
    await AuditChainService.createAuditEntry({
      equipmentId: equipment.id,
      environment: equipment.environment,
      action: 'STALE_TELEMETRY_DETECTED',
      ruleViolated: 'Sensor Freshness & Health Check',
      sensorValue: `sensorHealth=${payload.sensorHealth ?? 'N/A'}`,
      operator: payload.dataSource || 'INGESTION_PIPELINE',
    });
  }

  return {
    telemetry: complianceResult.telemetry,
    violations: complianceResult.violations,
    staleDetected,
    validationWarnings,
    twinState,
  };
}

import prisma from '../db/client';
import { handleFinancialGovernance } from './financeGovernance';
import { calculateAndStoreRisk } from './riskEngine';
import { AuditChainService } from './auditChainService';

export interface TelemetryPayload {
  equipmentId: string;
  environment?: string;
  dataSource?: 'VIRTUAL_SIM' | 'PHYSICAL_MQTT' | 'MANUAL_API' | string;
  simulationTick?: number;
  simulationClockIso?: string;
  timestamp?: string;
  isStale?: boolean;

  // Crane channels
  weight?: number;
  boomAngle?: number;
  workingRadius?: number;
  hookHeight?: number;
  hydraulicPressure?: number;
  motorTemperature?: number;
  engineHours?: number;
  fuelLevel?: number;
  windSpeed?: number;
  outriggerStatus?: string;
  brakeStatus?: string;
  wireRopeTension?: number;
  swingAngle?: number;
  alarmStatus?: string;
  emergencyStopStatus?: string;
  sensorHealth?: number;
  lat?: number;
  lng?: number;
  operatorId?: string;

  // Manufacturing channels
  temperature?: number;
  vibration?: number;
  rpm?: number;
  torque?: number;
  toolWear?: number;
  motorCurrent?: number;
  cycleTimeSec?: number;
  productionCount?: number;
  queueSize?: number;
  energyKwh?: number;
  operatingStatus?: string;
}

/**
 * Evaluates multidimensional load-radius capacity envelope for tower cranes
 * from `loadChartJson` using piecewise-linear interpolation.
 */
export function evaluateCraneLoadRadiusLimit(loadChartJson: string | null | undefined, workingRadius?: number, fallbackMaxLoad = 12000): number {
  if (!loadChartJson || typeof workingRadius !== 'number') return fallbackMaxLoad;
  try {
    const chart = JSON.parse(loadChartJson) as Array<{ radiusMeters: number; maxCapacityKg: number }>;
    if (!Array.isArray(chart) || chart.length === 0) return fallbackMaxLoad;

    const sorted = [...chart].sort((a, b) => a.radiusMeters - b.radiusMeters);
    if (workingRadius <= sorted[0].radiusMeters) return sorted[0].maxCapacityKg;
    if (workingRadius >= sorted[sorted.length - 1].radiusMeters) return sorted[sorted.length - 1].maxCapacityKg;

    for (let i = 0; i < sorted.length - 1; i++) {
      const p1 = sorted[i];
      const p2 = sorted[i + 1];
      if (workingRadius >= p1.radiusMeters && workingRadius <= p2.radiusMeters) {
        const t = (workingRadius - p1.radiusMeters) / (p2.radiusMeters - p1.radiusMeters);
        return Math.round(p1.maxCapacityKg + t * (p2.maxCapacityKg - p1.maxCapacityKg));
      }
    }
  } catch {
    return fallbackMaxLoad;
  }
  return fallbackMaxLoad;
}

export async function evaluateCompliance(telemetryData: TelemetryPayload) {
  const equipment = await prisma.equipment.findFirst({
    where: {
      OR: [
        { equipmentId: telemetryData.equipmentId },
        { id: telemetryData.equipmentId }
      ]
    },
    include: {
      extractedClauses: { where: { status: 'confirmed' } },
      operator: true,
    }
  });

  if (!equipment) throw new Error(`Equipment ${telemetryData.equipmentId} not found`);

  const mfgRules = await prisma.manufacturerRules.findFirst({ where: { equipmentId: equipment.id } });
  const govRules = await prisma.governmentRules.findFirst({ where: { equipmentId: equipment.id } });

  const mfgLimit = mfgRules?.maxLoad || 12000.0;
  const govLimit = govRules?.maxLoad || 11000.0;

  const contractClause = equipment.extractedClauses.find(c => c.category === 'Max Load');
  let contractLimit = 10000.0;
  if (contractClause) {
    try {
      const parsed = JSON.parse(contractClause.ruleJson);
      if (parsed.max_load) contractLimit = parsed.max_load;
    } catch { /* ignore malformed json */ }
  }

  // Crane-specific multidimensional load-radius envelope vs scalar limits
  const loadChartLimit = equipment.environment === 'heavy-equipment'
    ? evaluateCraneLoadRadiusLimit(equipment.loadChartJson, telemetryData.workingRadius, mfgLimit)
    : mfgLimit;

  const finalSafeLimit = Math.min(mfgLimit, govLimit, contractLimit, loadChartLimit);

  // Store Telemetry Record
  const telemetryRecord = await prisma.telemetry.create({
    data: {
      equipmentId: equipment.id,
      operatorId: telemetryData.operatorId || equipment.operatorId,
      environment: telemetryData.environment || equipment.environment,
      dataSource: telemetryData.dataSource || 'VIRTUAL_SIM',
      simulationTick: telemetryData.simulationTick ?? null,
      simulationClockIso: telemetryData.simulationClockIso ?? null,
      isStale: telemetryData.isStale ?? false,
      lat: telemetryData.lat ?? equipment.lat,
      lng: telemetryData.lng ?? equipment.lng,
      weight: telemetryData.weight,
      boomAngle: telemetryData.boomAngle,
      workingRadius: telemetryData.workingRadius,
      hookHeight: telemetryData.hookHeight,
      hydraulicPressure: telemetryData.hydraulicPressure,
      motorTemperature: telemetryData.motorTemperature ?? telemetryData.temperature,
      engineHours: telemetryData.engineHours,
      fuelLevel: telemetryData.fuelLevel,
      windSpeed: telemetryData.windSpeed,
      outriggerStatus: telemetryData.outriggerStatus || (equipment.environment === 'heavy-equipment' ? 'DEPLOYED_LOCKED' : null),
      brakeStatus: telemetryData.brakeStatus || (equipment.environment === 'heavy-equipment' ? 'ENGAGED_NORMAL' : null),
      wireRopeTension: typeof telemetryData.wireRopeTension === 'number'
        ? telemetryData.wireRopeTension
        : (equipment.environment === 'heavy-equipment' ? 45.0 : null),
      swingAngle: telemetryData.swingAngle ?? (equipment.environment === 'heavy-equipment' ? 120.0 : null),
      alarmStatus: telemetryData.alarmStatus || 'NORMAL',
      emergencyStopStatus: telemetryData.emergencyStopStatus || 'NORMAL',
      sensorHealth: telemetryData.sensorHealth ?? 99.5,
      rpm: telemetryData.rpm,
      torque: telemetryData.torque,
      vibration: telemetryData.vibration,
      toolWear: telemetryData.toolWear,
      motorCurrent: telemetryData.motorCurrent,
      cycleTimeSec: telemetryData.cycleTimeSec,
      productionCount: telemetryData.productionCount,
      queueSize: telemetryData.queueSize,
      energyKwh: telemetryData.energyKwh,
      operatingStatus: telemetryData.operatingStatus,
    }
  });

  // Record Telemetry Ingest in SHA-256 Audit Chain
  const sensorSummary = equipment.environment === 'manufacturing'
    ? `temp=${telemetryData.temperature ?? telemetryData.motorTemperature ?? 0}C, vib=${telemetryData.vibration ?? 0}mm/s, rpm=${telemetryData.rpm ?? 0}`
    : `weight=${telemetryData.weight || 0}kg, radius=${telemetryData.workingRadius || 0}m, wind=${telemetryData.windSpeed || 0}km/h`;

  await AuditChainService.createAuditEntry({
    equipmentId: equipment.id,
    environment: equipment.environment,
    action: 'TELEMETRY_INGEST',
    sensorValue: sensorSummary,
    operator: equipment.operator?.name || telemetryData.dataSource || 'SIMULATOR',
    location: `${telemetryRecord.lat.toFixed(4)}, ${telemetryRecord.lng.toFixed(4)}`,
  });

  const detectedViolations: Array<{
    clauseId?: string;
    type: string;
    severity: string;
    description: string;
    sensorValue: string;
    contractLimit: string;
    strictestSource: string;
    paymentHoldOnBreach: boolean;
  }> = [];

  if (equipment.environment === 'heavy-equipment') {
    // Check 1: Payload Overload vs Strictest Limit & Load-Radius Envelope
    if (telemetryData.weight && telemetryData.weight > finalSafeLimit) {
      const excessPct = Math.round(((telemetryData.weight - finalSafeLimit) / finalSafeLimit) * 100);
      const severity = excessPct > 20 ? 'Critical' : 'High';
      const sourceLabel = loadChartLimit < Math.min(mfgLimit, govLimit, contractLimit)
        ? `OEM Load-Radius Envelope (${telemetryData.workingRadius}m)`
        : 'Rental Agreement Clause 4.1';
      detectedViolations.push({
        clauseId: contractClause?.id,
        type: 'Overload',
        severity,
        description: `Asset ${equipment.equipmentId} payload (${telemetryData.weight.toLocaleString()}kg) exceeded strictest limit (${finalSafeLimit.toLocaleString()}kg via ${sourceLabel}) by ${excessPct}%.`,
        sensorValue: `${telemetryData.weight.toLocaleString()} kg`,
        contractLimit: `${finalSafeLimit.toLocaleString()} kg (Strictest Limit)`,
        strictestSource: sourceLabel,
        paymentHoldOnBreach: contractClause ? contractClause.paymentHoldOnBreach : true,
      });
    }

    // Check 2: High Wind Speed Limit (Strictest confirmed wind clause or 45 km/h)
    const windClause = equipment.extractedClauses.find(c => c.category === 'Maximum Wind Speed');
    let windLimit = 45.0;
    if (windClause) {
      try {
        const parsed = JSON.parse(windClause.ruleJson);
        if (parsed.max_wind_speed) windLimit = parsed.max_wind_speed;
      } catch { /* fallback */ }
    }
    if (telemetryData.windSpeed && telemetryData.windSpeed > windLimit) {
      const severity = telemetryData.windSpeed > 50.0 ? 'Critical' : 'High';
      detectedViolations.push({
        clauseId: windClause?.id,
        type: 'High Wind',
        severity,
        description: `Sustained wind speed (${telemetryData.windSpeed} km/h) exceeded maximum allowable limit (${windLimit.toFixed(1)} km/h Insurance Exclusion Clause).`,
        sensorValue: `${telemetryData.windSpeed} km/h`,
        contractLimit: `${windLimit.toFixed(1)} km/h`,
        strictestSource: 'Insurance Exclusion Clause 14.2',
        paymentHoldOnBreach: windClause ? windClause.paymentHoldOnBreach : true,
      });
    }
  } else {
    // Manufacturing dynamic evaluation against CONFIRMED ExtractedClauses only (upper, lower, range)
    const metricValues: Record<string, number | undefined> = {
      temperature: telemetryData.temperature ?? telemetryData.motorTemperature,
      motorTemperature: telemetryData.motorTemperature ?? telemetryData.temperature,
      vibration: telemetryData.vibration,
      rpm: telemetryData.rpm,
      torque: telemetryData.torque,
      toolWear: telemetryData.toolWear,
      motorCurrent: telemetryData.motorCurrent,
    };

    for (const clause of equipment.extractedClauses) {
      if (!clause.parsedCondition) continue;
      try {
        const cond = JSON.parse(clause.parsedCondition);
        const val = metricValues[cond.metric];
        if (typeof val !== 'number') continue;

        let violated = false;
        let limitText = '';
        if (cond.operator === '>' && typeof cond.threshold === 'number' && val > cond.threshold) {
          violated = true;
          limitText = `<= ${cond.threshold} ${cond.unit || ''}`.trim();
        } else if (cond.operator === '<' && typeof cond.threshold === 'number' && val < cond.threshold) {
          violated = true;
          limitText = `>= ${cond.threshold} ${cond.unit || ''}`.trim();
        } else if (cond.operator === 'range' && typeof cond.min === 'number' && typeof cond.max === 'number' && (val < cond.min || val > cond.max)) {
          violated = true;
          limitText = `[${cond.min}, ${cond.max}] ${cond.unit || ''}`.trim();
        }

        if (violated) {
          const isSevere =
            (cond.operator === '>' && cond.threshold > 0 && val > cond.threshold * 1.1) ||
            (cond.operator === '<' && cond.threshold > 0 && val < cond.threshold * 0.85) ||
            (cond.operator === 'range' && (val < cond.min * 0.85 || val > cond.max * 1.1));
          const severity = isSevere ? 'Critical' : 'High';
          detectedViolations.push({
            clauseId: clause.id,
            type: clause.category,
            severity,
            description: `${equipment.equipmentId} ${clause.category} reading (${val} ${cond.unit || ''}) violated confirmed rule (${limitText}).`,
            sensorValue: `${val} ${cond.unit || ''}`.trim(),
            contractLimit: limitText,
            strictestSource: `Confirmed Clause (${clause.category})`,
            paymentHoldOnBreach: Boolean(clause.paymentHoldOnBreach),
          });
        }
      } catch {
        // Ignore unparseable clause conditions
      }
    }
  }

  // Process & Store Detected Violations with Explainable Risk Calculation
  const createdViolations = [];
  for (const vio of detectedViolations) {
    const riskResult = await calculateAndStoreRisk(equipment.id, vio.severity);

    const createdVio = await prisma.violation.create({
      data: {
        equipmentId: equipment.id,
        telemetryId: telemetryRecord.id,
        clauseId: vio.clauseId,
        operatorId: telemetryData.operatorId || equipment.operatorId,
        type: vio.type,
        severity: vio.severity,
        description: vio.description,
        sensorValue: vio.sensorValue,
        contractLimit: vio.contractLimit,
        strictestSource: vio.strictestSource,
        riskScore: riskResult.score,
        riskFactors: JSON.stringify(riskResult.explainableBreakdown),
      }
    });
    createdViolations.push(createdVio);

    await AuditChainService.createAuditEntry({
      equipmentId: equipment.id,
      environment: equipment.environment,
      violationId: createdVio.id,
      action: 'STRICTEST_VIOLATION_DETECTED',
      ruleViolated: vio.type,
      sensorValue: vio.sensorValue,
      operator: equipment.operator?.name || 'System Compliance Engine',
      location: `${telemetryRecord.lat.toFixed(4)}, ${telemetryRecord.lng.toFixed(4)}`,
      riskScore: riskResult.score,
      detailsJson: JSON.stringify({
        violationId: createdVio.id,
        clauseId: vio.clauseId,
        explainableRisk: riskResult.explainableBreakdown,
      }),
    });

    await prisma.alert.create({
      data: {
        equipmentId: equipment.id,
        violationId: createdVio.id,
        escalationLevel: vio.severity === 'Critical' ? 'INSURANCE_COMPANY' : 'FINANCE',
        channel: 'DASHBOARD',
        message: `${vio.type} BREACH (${vio.severity}): ${vio.description}`,
        recipient: 'Operations & Compliance Desk',
      }
    });

    // Payment holds ONLY trigger on qualifying actual contractual breaches with paymentHoldOnBreach=true
    if (['High', 'Critical'].includes(vio.severity) && vio.paymentHoldOnBreach) {
      await handleFinancialGovernance(equipment.id, createdVio.id, vio.description);
    }
  }

  const latestRisk = await calculateAndStoreRisk(equipment.id);
  const complianceScorePct = Math.max(0, Math.min(100, parseFloat((100 - latestRisk.score * 0.45).toFixed(1))));

  await prisma.equipment.update({
    where: { id: equipment.id },
    data: {
      currentRisk: latestRisk.score,
      complianceScore: complianceScorePct,
      riskCategory: latestRisk.category,
      status: latestRisk.category === 'Critical' ? 'Critical' : latestRisk.category === 'High' ? 'Warning' : 'Operational',
      lat: telemetryData.lat || equipment.lat,
      lng: telemetryData.lng || equipment.lng,
    }
  });

  return {
    telemetry: telemetryRecord,
    violations: createdViolations,
    finalSafeLimit,
    complianceScorePct,
    overallRisk: latestRisk.score,
    explainableRisk: latestRisk.explainableBreakdown,
  };
}

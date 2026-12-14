import prisma from '../db/client';
import { handleFinancialGovernance } from './financeGovernance';
import { calculateAndStoreRisk } from './riskEngine';
import { AuditChainService } from './auditChainService';

export interface TelemetryPayload {
  equipmentId: string;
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

  // Fetch 4-Way Rule Envelopes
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
    } catch (e) {}
  }

  // Final Safe Limit = STRICTEST applicable rule (10,000 kg)
  const finalSafeLimit = Math.min(mfgLimit, govLimit, contractLimit);

  // Store Telemetry Record
  const telemetryRecord = await prisma.telemetry.create({
    data: {
      equipmentId: equipment.id,
      operatorId: telemetryData.operatorId || equipment.operatorId,
      lat: telemetryData.lat || equipment.lat,
      lng: telemetryData.lng || equipment.lng,
      weight: telemetryData.weight,
      boomAngle: telemetryData.boomAngle,
      workingRadius: telemetryData.workingRadius,
      hookHeight: telemetryData.hookHeight,
      hydraulicPressure: telemetryData.hydraulicPressure,
      motorTemperature: telemetryData.motorTemperature,
      engineHours: telemetryData.engineHours,
      fuelLevel: telemetryData.fuelLevel,
      windSpeed: telemetryData.windSpeed,
      outriggerStatus: telemetryData.outriggerStatus || 'DEPLOYED_LOCKED',
      brakeStatus: telemetryData.brakeStatus || 'ENGAGED_NORMAL',
      wireRopeTension: typeof telemetryData.wireRopeTension === 'number' ? telemetryData.wireRopeTension : 45.0,
      swingAngle: telemetryData.swingAngle || 120.0,
      alarmStatus: telemetryData.alarmStatus || 'NORMAL',
      emergencyStopStatus: telemetryData.emergencyStopStatus || 'NORMAL',
      sensorHealth: telemetryData.sensorHealth ?? 99.5,
    }
  });

  // Record Telemetry Ingest in SHA-256 Audit Chain
  await AuditChainService.createAuditEntry({
    equipmentId: equipment.id,
    action: 'TELEMETRY_INGEST',
    sensorValue: `weight: ${telemetryData.weight || 0}kg, wind: ${telemetryData.windSpeed || 0}km/h`,
    operator: equipment.operator?.name || 'Carlos Mendez',
    location: `${telemetryRecord.lat.toFixed(4)}, ${telemetryRecord.lng.toFixed(4)}`,
  });

  const detectedViolations = [];

  // Check 1: Payload Overload vs Strictest Limit (10,000kg)
  if (telemetryData.weight && telemetryData.weight > finalSafeLimit) {
    const excessPct = Math.round(((telemetryData.weight - finalSafeLimit) / finalSafeLimit) * 100);
    const severity = excessPct > 20 ? 'Critical' : 'High';
    detectedViolations.push({
      clauseId: contractClause?.id,
      type: 'Overload',
      severity,
      description: `Asset ${equipment.equipmentId} payload (${telemetryData.weight.toLocaleString()}kg) exceeded 4-Way Strictest Clause limit (${finalSafeLimit.toLocaleString()}kg) by ${excessPct}%.`,
      sensorValue: `${telemetryData.weight.toLocaleString()} kg`,
      contractLimit: `${finalSafeLimit.toLocaleString()} kg (Strictest Limit)`,
      strictestSource: 'Rental Agreement Clause 4.1',
      paymentHoldOnBreach: true,
    });
  }

  // Check 2: High Wind Speed Limit (Strictest: 45 km/h)
  if (telemetryData.windSpeed && telemetryData.windSpeed > 45.0) {
    const windClause = equipment.extractedClauses.find(c => c.category === 'Maximum Wind Speed');
    const severity = telemetryData.windSpeed > 50.0 ? 'Critical' : 'High';
    detectedViolations.push({
      clauseId: windClause?.id,
      type: 'High Wind',
      severity,
      description: `Sustained wind speed (${telemetryData.windSpeed} km/h) exceeded maximum allowable limit (45.0 km/h Insurance Exclusion Clause).`,
      sensorValue: `${telemetryData.windSpeed} km/h`,
      contractLimit: '45.0 km/h',
      strictestSource: 'Insurance Exclusion Clause 14.2',
      paymentHoldOnBreach: true,
    });
  }

  // Process & Store Detected Violations with Explainable Risk Calculation
  const createdViolations = [];
  for (const vio of detectedViolations) {
    // Compute Explainable Risk Breakdown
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

    // Cryptographic SHA-256 Hash Chain Entry
    await AuditChainService.createAuditEntry({
      equipmentId: equipment.id,
      violationId: createdVio.id,
      action: 'STRICTEST_VIOLATION_DETECTED',
      ruleViolated: vio.type,
      sensorValue: vio.sensorValue,
      operator: equipment.operator?.name || 'Carlos Mendez',
      location: `${telemetryRecord.lat.toFixed(4)}, ${telemetryRecord.lng.toFixed(4)}`,
      riskScore: riskResult.score,
      detailsJson: JSON.stringify({
        violationId: createdVio.id,
        clauseId: vio.clauseId,
        explainableRisk: riskResult.explainableBreakdown,
      }),
    });

    // Create Alert
    await prisma.alert.create({
      data: {
        equipmentId: equipment.id,
        violationId: createdVio.id,
        escalationLevel: vio.severity === 'Critical' ? 'INSURANCE_COMPANY' : 'FINANCE',
        channel: 'DASHBOARD',
        message: `${vio.type} BREACH (${vio.severity}): ${vio.description}`,
        recipient: 'Finance & Compliance Adjudication Desk',
      }
    });

    // Financial Governance (Freeze Linked Vendor Invoice on Breach)
    if (['High', 'Critical'].includes(vio.severity) && vio.paymentHoldOnBreach) {
      await handleFinancialGovernance(equipment.id, createdVio.id, vio.description);
    }
  }

  // Return Telemetry and Breach Results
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


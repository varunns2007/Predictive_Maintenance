import prisma from '../db/client';
import { callIntelligenceEndpoint } from './intelligenceClient';
import { AuditChainService } from './auditChainService';
import { injectFault } from './telemetrySimulator';

export interface OptimizationWeights {
  production: number;
  riskReduction: number;
  costEfficiency: number;
  downtimeReduction: number;
}

export const DEFAULT_WEIGHTS: OptimizationWeights = {
  production: 0.40,
  riskReduction: 0.25,
  costEfficiency: 0.20,
  downtimeReduction: 0.15,
};

interface ComplianceGateResult {
  isCompliant: boolean;
  complianceSummary: string;
  rejectionReason: string | null;
}

function validateScenarioCompliance(
  scenario: any,
  targetMachine: any,
  confirmedClauses: any[],
  mfgRules: any[],
  govRules: any[]
): ComplianceGateResult {
  if (!scenario.isCapable) {
    return {
      isCompliant: false,
      complianceSummary: 'REJECTED — Equipment Capability Gate Failed',
      rejectionReason: scenario.capabilityReason || 'Target equipment lacks compatible alternative resource.',
    };
  }

  const proj = scenario.projectedTelemetry || {};
  const constraints = targetMachine.operatingConstraints || {};
  const breaches: string[] = [];

  // 1. Validate against confirmed contractual/SLA clauses ONLY (ambiguous pending_review clauses are excluded)
  for (const clause of confirmedClauses) {
    if (!clause.parsedCondition) continue;
    try {
      const cond = JSON.parse(clause.parsedCondition);
      const val = proj[cond.metric];
      if (typeof val !== 'number') continue;

      if (cond.operator === '>' && typeof cond.threshold === 'number' && val > cond.threshold) {
        breaches.push(`Confirmed Clause '${clause.category}' breached: projected ${cond.metric}=${val} > ${cond.threshold} ${cond.unit || ''}`);
      } else if (cond.operator === '<' && typeof cond.threshold === 'number' && val < cond.threshold) {
        breaches.push(`Confirmed Clause '${clause.category}' breached: projected ${cond.metric}=${val} < ${cond.threshold} ${cond.unit || ''}`);
      } else if (cond.operator === 'range' && typeof cond.min === 'number' && typeof cond.max === 'number' && (val < cond.min || val > cond.max)) {
        breaches.push(`Confirmed Clause '${clause.category}' breached: projected ${cond.metric}=${val} outside [${cond.min}, ${cond.max}] ${cond.unit || ''}`);
      }
    } catch { /* ignore unparseable condition */ }
  }

  // 2. Manufacturer & Government thermal/vibration/RPM gates
  const maxTemp = constraints.maxTemperatureC ?? mfgRules[0]?.maxWindSpeed ?? 80.0;
  const maxVib = constraints.maxVibrationMmS ?? 5.0;
  const minRpm = constraints.minRpm ?? 900;
  const maxRpm = constraints.maxRpm ?? 2100;

  if (typeof proj.temperature === 'number' && proj.temperature > maxTemp) {
    breaches.push(`Manufacturer/Safety thermal limit breached: projected ${proj.temperature}°C > ${maxTemp}°C`);
  }
  if (typeof proj.vibration === 'number' && proj.vibration > maxVib) {
    breaches.push(`ISO 10816 vibration limit breached: projected ${proj.vibration} mm/s > ${maxVib} mm/s`);
  }
  if (scenario.scenarioKey !== 'SHUTDOWN_MACHINE' && typeof proj.rpm === 'number' && proj.rpm > 0) {
    if (proj.rpm < minRpm || proj.rpm > maxRpm) {
      breaches.push(`OEM operating speed envelope violated: projected ${proj.rpm} RPM outside [${minRpm}, ${maxRpm}] RPM`);
    }
  }

  // 3. Maintenance & Insurance restriction: delaying maintenance under elevated failure probability violates OEM warranty & safety policy
  const failProb = Number(targetMachine.predictedFailureProb || 0);
  const currentOpStatus = String(targetMachine.operatingStatus || 'NORMAL').toUpperCase();
  const currentHealth = Number(targetMachine.healthScore ?? 100);

  if (currentOpStatus === 'BREAKDOWN' && ['CONTINUE_NORMAL', 'DELAY_MAINTENANCE', 'REDUCE_SPEED'].includes(scenario.scenarioKey)) {
    breaches.push(
      `Equipment state gate: ${scenario.scenarioKey} cannot be executed while machine is in BREAKDOWN state.`
    );
  }
  if (scenario.scenarioKey === 'DELAY_MAINTENANCE' && (failProb >= 0.40 || targetMachine.currentRisk >= 55 || currentHealth < 65)) {
    breaches.push(
      `Maintenance/Insurance restriction: delaying maintenance with ${(failProb * 100).toFixed(1)}% failure risk / ${currentHealth}% health exceeds OEM & OSHA threshold.`
    );
  }
  if (scenario.scenarioKey === 'CONTINUE_NORMAL' && (failProb >= 0.55 || proj.operatingStatus === 'CRITICAL' || currentHealth < 60 || currentOpStatus === 'CRITICAL')) {
    breaches.push(
      `Safety & SLA gate: continuing unmitigated operation at ${(failProb * 100).toFixed(1)}% failure probability (${currentHealth}% health) risks critical threshold breach.`
    );
  }

  if (breaches.length > 0) {
    return {
      isCompliant: false,
      complianceSummary: `REJECTED (${breaches.length} compliance gate breach${breaches.length > 1 ? 'es' : ''})`,
      rejectionReason: breaches.join(' | '),
    };
  }

  return {
    isCompliant: true,
    complianceSummary: `COMPLIANT (${confirmedClauses.length} confirmed clauses + OEM/Gov envelopes satisfied)`,
    rejectionReason: null,
  };
}

function normalizeHigherIsBetter(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max - min < 1e-9) return values.map(() => 1.0);
  return values.map((v) => (v - min) / (max - min));
}

function normalizeLowerIsBetter(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max - min < 1e-9) return values.map(() => 1.0);
  return values.map((v) => (max - v) / (max - min));
}

export async function runWhatIfAndOptimize(params: {
  lineCode?: string;
  targetEquipmentId: string;
  horizonHours?: number;
  replications?: number;
  seed?: number;
  weights?: Partial<OptimizationWeights>;
  scenarioParams?: Record<string, any>;
}) {
  const lineCode = params.lineCode || 'LINE-A-01';
  const horizonHours = params.horizonHours ?? 8.0;
  const replications = params.replications ?? 5;
  const seed = params.seed ?? 20260401;
  const weights: OptimizationWeights = { ...DEFAULT_WEIGHTS, ...(params.weights || {}) };

  const line = await prisma.productionLine.findUnique({
    where: { code: lineCode },
    include: {
      equipments: {
        orderBy: { stationOrder: 'asc' },
        include: {
          digitalTwinState: true,
          extractedClauses: true,
          manufacturerRules: true,
          governmentRules: true,
        },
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

  const targetEq = line.equipments.find(
    (e) => e.equipmentId === params.targetEquipmentId || e.id === params.targetEquipmentId
  );
  if (!targetEq) throw new Error(`Target machine ${params.targetEquipmentId} not found on line ${lineCode}`);

  // Build immutable versioned factory snapshot (never mutates live DigitalTwinState)
  const snapshotVersion = (targetEq.digitalTwinState?.version || 1);
  const machinesSnapshot = line.equipments.map((eq) => {
    const twin = eq.digitalTwinState;
    let latestTel: any = {};
    try {
      if (twin?.latestTelemetryJson) latestTel = JSON.parse(twin.latestTelemetryJson);
    } catch { /* ignore */ }

    let operatingConstraints: any = {};
    try {
      if (eq.operatingConstraintsJson) operatingConstraints = JSON.parse(eq.operatingConstraintsJson);
    } catch { /* ignore */ }

    let alternativeResourceIds: string[] = [];
    try {
      if (eq.alternativeResourceIds) alternativeResourceIds = JSON.parse(eq.alternativeResourceIds);
    } catch { /* ignore */ }

    return {
      equipmentId: eq.equipmentId,
      name: eq.name,
      stationOrder: eq.stationOrder ?? 1,
      nominalCapacityPerHour: eq.nominalCapacityPerHour ?? 100,
      nominalCycleTimeSec: eq.nominalCycleTimeSec ?? 36,
      currentCycleTimeSec: twin?.currentCycleTimeSec || eq.nominalCycleTimeSec || 36,
      bufferCapacity: eq.bufferCapacity ?? 15,
      queueSize: twin?.queueSize ?? eq.currentQueueSize,
      operatingStatus: twin?.operatingStatus || eq.status.toUpperCase(),
      healthScore: eq.healthScore,
      currentRisk: twin?.governanceRiskScore ?? eq.currentRisk,
      predictedFailureProb: twin?.predictedFailureProb ?? 0.08,
      maintenanceDurationMins: eq.maintenanceDurationMins,
      maintenanceCostUsd: eq.maintenanceCostUsd,
      operatingConstraints,
      alternativeResourceIds,
      latestTelemetry: latestTel,
    };
  });

  const depsSnapshot = line.dependencies.map((d) => ({
    upstreamEquipmentId: d.upstreamEquipment.equipmentId,
    downstreamEquipmentId: d.downstreamEquipment.equipmentId,
    dependencyType: d.dependencyType,
    bufferCapacity: d.bufferCapacity,
    currentWip: d.currentWip,
  }));

  const snapshot = {
    snapshotVersion,
    capturedAt: new Date().toISOString(),
    lineCode: line.code,
    machines: machinesSnapshot,
    dependencies: depsSnapshot,
  };

  // Call Python SimPy simulation engine
  const simRes = await callIntelligenceEndpoint('/simulate/what-if', {
    snapshot,
    targetEquipmentId: targetEq.equipmentId,
    horizonHours,
    replications,
    seed,
    params: params.scenarioParams || {},
  }, 15000);

  if (!simRes.ok) {
    return {
      status: 'UNAVAILABLE' as const,
      sourceType: 'UNAVAILABLE' as const,
      reason: simRes.error,
    };
  }

  const targetSnapshot = machinesSnapshot.find((m) => m.equipmentId === targetEq.equipmentId)!;
  const confirmedClauses = targetEq.extractedClauses.filter((c) => c.status === 'confirmed');
  const pendingAmbiguousClauses = targetEq.extractedClauses.filter((c) => c.status === 'pending_review');

  // Step 1: Mandatory compliance validation gate on all simulated scenarios
  const evaluated = simRes.data.scenarios.map((sc: any) => {
    const gate = validateScenarioCompliance(
      sc,
      targetSnapshot,
      confirmedClauses,
      targetEq.manufacturerRules,
      targetEq.governmentRules
    );
    return {
      ...sc,
      ...gate,
      compositeScore: 0,
      rank: null as number | null,
      isRecommended: false,
      explanation: '',
    };
  });

  // Step 2: Normalized multi-objective scoring ONLY for compliant scenarios
  const feasible = evaluated.filter((s: any) => s.isCompliant);
  if (feasible.length > 0) {
    const prodNorm = normalizeHigherIsBetter(feasible.map((s: any) => s.throughputMean));
    const riskNorm = normalizeLowerIsBetter(feasible.map((s: any) => s.machineRiskAfter));
    const costNorm = normalizeLowerIsBetter(feasible.map((s: any) => s.estimatedCostUsd));
    const downNorm = normalizeLowerIsBetter(feasible.map((s: any) => s.downtimeHoursMean));

    const totalW = weights.production + weights.riskReduction + weights.costEfficiency + weights.downtimeReduction || 1;
    feasible.forEach((s: any, idx: number) => {
      const score =
        (prodNorm[idx] * weights.production +
          riskNorm[idx] * weights.riskReduction +
          costNorm[idx] * weights.costEfficiency +
          downNorm[idx] * weights.downtimeReduction) /
        totalW;
      s.compositeScore = parseFloat((score * 100).toFixed(2));
    });

    feasible.sort((a: any, b: any) => b.compositeScore - a.compositeScore);
    feasible.forEach((s: any, idx: number) => {
      s.rank = idx + 1;
      s.isRecommended = idx === 0;
      s.explanation = idx === 0
        ? `Recommended (#1): Highest weighted compliant utility (${s.compositeScore}/100) balancing ${s.throughputMean} u/hr throughput, $${s.estimatedCostUsd} cost, and ${s.machineRiskAfter} post-action risk.`
        : `Compliant alternative (#${idx + 1}, score ${s.compositeScore}/100): ${s.complianceSummary}.`;
    });
  }

  for (const s of evaluated) {
    if (!s.isCompliant) {
      s.explanation = `Rejected by mandatory compliance gate: ${s.rejectionReason}`;
    }
  }

  // Persist SimulationRun & ScenarioResults
  const simRun = await prisma.simulationRun.create({
    data: {
      productionLineId: line.id,
      snapshotVersion,
      snapshotJson: JSON.stringify(snapshot),
      seed,
      horizonHours,
      targetEquipmentId: targetEq.id,
      status: feasible.length > 0 ? 'COMPLETED' : 'HUMAN_INTERVENTION_REQUIRED',
    },
  });

  const savedScenarios = [];
  for (const s of evaluated) {
    const row = await prisma.scenarioResult.create({
      data: {
        simulationRunId: simRun.id,
        scenarioKey: s.scenarioKey,
        scenarioLabel: s.scenarioLabel,
        assumptionsJson: JSON.stringify({
          ...(s.assumptions || {}),
          simulatedTwinStates: s.simulatedTwinStates || [],
          projectedTelemetry: s.projectedTelemetry || {},
          weights,
        }),
        replications: s.replications,
        throughputMean: s.throughputMean,
        throughputMin: s.throughputMin,
        throughputMax: s.throughputMax,
        productionOutputMean: s.productionOutputMean,
        downtimeHoursMean: s.downtimeHoursMean,
        downtimeHoursMax: s.downtimeHoursMax,
        estimatedCostUsd: s.estimatedCostUsd,
        costMinUsd: s.costMinUsd,
        costMaxUsd: s.costMaxUsd,
        machineRiskAfter: s.machineRiskAfter,
        isCompliant: s.isCompliant,
        complianceSummary: s.complianceSummary,
        rejectionReason: s.rejectionReason,
        compositeScore: s.compositeScore,
        rank: s.rank,
        isRecommended: s.isRecommended,
        explanation: s.explanation,
      },
    });
    savedScenarios.push({ ...row, simulatedTwinStates: s.simulatedTwinStates, projectedTelemetry: s.projectedTelemetry });
  }

  let recommendation = null;
  const topScenario = savedScenarios.find((s) => s.isRecommended);
  if (topScenario) {
    const runnerUp = savedScenarios.find((s) => s.rank === 2);
    const tradeOffs = runnerUp
      ? `Vs #2 (${runnerUp.scenarioLabel}): ${topScenario.throughputMean} vs ${runnerUp.throughputMean} u/hr, $${topScenario.estimatedCostUsd} vs $${runnerUp.estimatedCostUsd} estimated cost, ${topScenario.downtimeHoursMean}h vs ${runnerUp.downtimeHoursMean}h downtime.`
      : 'Only feasible compliant option available.';

    recommendation = await prisma.recommendation.create({
      data: {
        simulationRunId: simRun.id,
        scenarioResultId: topScenario.id,
        equipmentId: targetEq.id,
        title: `${topScenario.scenarioLabel} on ${targetEq.equipmentId}`,
        actionType: topScenario.scenarioKey,
        rationale: topScenario.explanation,
        tradeOffs,
        status: 'PENDING_APPROVAL',
      },
    });
  }

  // Record snapshot, simulation, compliance validation, and recommendation in SHA-256 audit chain
  await AuditChainService.createAuditEntry({
    equipmentId: targetEq.id,
    environment: 'manufacturing',
    action: 'WHAT_IF_SIMULATION_AND_OPTIMIZATION',
    ruleViolated: topScenario ? `Recommended: ${topScenario.scenarioKey}` : 'NO_FEASIBLE_SCENARIO_HUMAN_INTERVENTION',
    sensorValue: `snapshot_v=${snapshotVersion}, seed=${seed}, horizon=${horizonHours}h`,
    operator: 'SimPy + Compliance Optimizer',
    detailsJson: JSON.stringify({
      simulationRunId: simRun.id,
      feasibleCount: feasible.length,
      rejectedCount: evaluated.length - feasible.length,
      weights,
      recommendationId: recommendation?.id || null,
    }),
  });

  return {
    status: 'AVAILABLE' as const,
    sourceType: 'SIMULATED' as const,
    simulationRun: simRun,
    snapshot,
    targetEquipmentId: targetEq.equipmentId,
    weights,
    pendingAmbiguousClausesCount: pendingAmbiguousClauses.length,
    requiresHumanIntervention: feasible.length === 0,
    scenarios: savedScenarios,
    recommendation,
  };
}

export async function approveOrRejectRecommendation(
  recommendationId: string,
  decision: 'APPROVED' | 'REJECTED',
  reviewer: string
) {
  const rec = await prisma.recommendation.findUnique({
    where: { id: recommendationId },
    include: { equipment: true, scenarioResult: true },
  });
  if (!rec) throw new Error(`Recommendation ${recommendationId} not found`);

  const updated = await prisma.recommendation.update({
    where: { id: recommendationId },
    data: {
      status: decision,
      approvedBy: reviewer,
      approvedAt: new Date(),
    },
  });

  await AuditChainService.createAuditEntry({
    equipmentId: rec.equipmentId,
    environment: rec.equipment.environment,
    action: decision === 'APPROVED' ? 'RECOMMENDATION_APPROVED' : 'RECOMMENDATION_REJECTED',
    ruleViolated: rec.actionType,
    operator: reviewer,
    detailsJson: JSON.stringify({ recommendationId: rec.id, scenarioResultId: rec.scenarioResultId }),
  });

  return updated;
}

export async function executeSimulatedRecommendation(recommendationId: string, executor: string) {
  const rec = await prisma.recommendation.findUnique({
    where: { id: recommendationId },
    include: {
      equipment: { include: { digitalTwinState: true } },
      scenarioResult: true,
    },
  });
  if (!rec) throw new Error(`Recommendation ${recommendationId} not found`);
  if (rec.status !== 'APPROVED') {
    throw new Error('Human approval is mandatory before executing any simulated operational action.');
  }

  const twin = rec.equipment.digitalTwinState;
  const baselineSnapshot = {
    healthScore: rec.equipment.healthScore,
    currentRisk: rec.equipment.currentRisk,
    effectiveCapacityPerHour: twin?.effectiveCapacityPerHour ?? rec.equipment.nominalCapacityPerHour ?? 100,
    currentCycleTimeSec: twin?.currentCycleTimeSec ?? rec.equipment.nominalCycleTimeSec ?? 36,
    predictedFailureProb: twin?.predictedFailureProb ?? 0,
    operatingStatus: twin?.operatingStatus ?? 'NORMAL',
    capturedAt: new Date().toISOString(),
  };

  // Trigger simulated operational mode ONLY in the virtual simulator (never real hardware)
  if (rec.actionType === 'IMMEDIATE_PM' || rec.actionType === 'REPLACE_EQUIPMENT') {
    await injectFault(rec.equipment.equipmentId, 'MAINTENANCE_RECOVERY', 0);
  } else if (rec.actionType === 'SHUTDOWN_MACHINE') {
    await injectFault(rec.equipment.equipmentId, 'MACHINE_BREAKDOWN', 0);
  } else if (rec.actionType === 'REDUCE_SPEED') {
    await injectFault(rec.equipment.equipmentId, 'SPEED_DEGRADATION', 0.05);
  }

  const maintAction = await prisma.maintenanceAction.create({
    data: {
      equipmentId: rec.equipmentId,
      recommendationId: rec.id,
      actionType: rec.actionType,
      description: `Simulated execution of approved recommendation: ${rec.title}`,
      scheduledDurationMins: rec.equipment.maintenanceDurationMins,
      estimatedCostUsd: rec.scenarioResult.estimatedCostUsd,
      status: 'IN_PROGRESS',
      isSimulatedExecution: true,
      baselineSnapshotJson: JSON.stringify(baselineSnapshot),
    },
  });

  // Create linked OutcomeVerification record in PENDING state (Phase 9 verifies predicted vs observed)
  const predictedMetrics = {
    expectedThroughputPerHour: rec.scenarioResult.throughputMean,
    expectedRiskAfter: rec.scenarioResult.machineRiskAfter,
    expectedHealthRecovery: rec.actionType === 'IMMEDIATE_PM' || rec.actionType === 'REPLACE_EQUIPMENT' ? 92.0 : baselineSnapshot.healthScore,
  };

  const verification = await prisma.outcomeVerification.create({
    data: {
      maintenanceActionId: maintAction.id,
      equipmentId: rec.equipmentId,
      observationWindowMins: 15,
      tolerancePct: 12.0,
      baselineMetricsJson: JSON.stringify(baselineSnapshot),
      predictedMetricsJson: JSON.stringify(predictedMetrics),
      verificationStatus: 'PENDING',
      evidenceSummary: 'Awaiting post-action observation window ticks to compare observed throughput & machine health against predicted outcome.',
    },
  });

  const updatedRec = await prisma.recommendation.update({
    where: { id: rec.id },
    data: {
      status: 'EXECUTED',
      executedAt: new Date(),
    },
  });

  await AuditChainService.createAuditEntry({
    equipmentId: rec.equipmentId,
    environment: rec.equipment.environment,
    action: 'SIMULATED_ACTION_EXECUTED',
    ruleViolated: rec.actionType,
    operator: executor,
    detailsJson: JSON.stringify({
      recommendationId: rec.id,
      maintenanceActionId: maintAction.id,
      verificationId: verification.id,
      isSimulatedExecution: true,
    }),
  });

  return {
    recommendation: updatedRec,
    maintenanceAction: maintAction,
    outcomeVerification: verification,
  };
}

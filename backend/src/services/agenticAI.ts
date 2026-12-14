import prisma from '../db/client';
import { AuditChainService } from './auditChainService';
import { runProductionLineAnalysis } from '../routes/productionRoutes';

export async function processAgenticQuery(
  userPrompt: string
): Promise<{ answer: string; data?: any; structuredCards?: any[]; suggestedAction?: any }> {
  const queryLower = userPrompt.toLowerCase();

  // 1. Most likely machine to fail / predictive maintenance queries
  if (
    queryLower.includes('fail') ||
    queryLower.includes('likely') ||
    queryLower.includes('degrad') ||
    queryLower.includes('predict') ||
    queryLower.includes('why is')
  ) {
    const mfgMachines = await prisma.equipment.findMany({
      where: { environment: 'manufacturing' },
      include: {
        digitalTwinState: true,
        predictionRecords: { orderBy: { timestamp: 'desc' }, take: 1 },
      },
      orderBy: { stationOrder: 'asc' },
    });

    const ranked = [...mfgMachines].sort((a, b) => {
      const pa = a.digitalTwinState?.predictedFailureProb ?? (100 - a.healthScore) / 100;
      const pb = b.digitalTwinState?.predictedFailureProb ?? (100 - b.healthScore) / 100;
      return pb - pa;
    });

    const top = ranked[0];
    if (!top) {
      return { answer: 'No manufacturing machines are currently registered in the TwinSense database.' };
    }

    const latestPred = top.predictionRecords[0];
    const failProb = top.digitalTwinState?.predictedFailureProb ?? latestPred?.failureProbability;
    let contributions: any = {};
    try {
      if (latestPred?.featureContributionsJson) {
        contributions = JSON.parse(latestPred.featureContributionsJson);
      }
    } catch { /* ignore */ }

    const topDrivers = (contributions.shap || contributions.deviations || [])
      .slice(0, 3)
      .map((d: any) => `${d.feature} (${d.value ?? ''})`)
      .join(', ');

    const answer =
      failProb !== null && failProb !== undefined
        ? `${top.equipmentId} (${top.name}) currently shows the highest risk with a ${(failProb * 100).toFixed(1)}% model-derived failure probability and ${top.healthScore}% machine health.${topDrivers ? ` Primary feature drivers: ${topDrivers}.` : ''} ${latestPred?.horizonSummary || ''}`
        : `${top.equipmentId} (${top.name}) has ${top.healthScore}% machine health (status: ${top.digitalTwinState?.operatingStatus || top.status}). Run ML inference to generate calibrated SHAP fault attributions.`;

    const structuredCards = ranked.map((m) => {
      const p = m.predictionRecords[0];
      const prob = m.digitalTwinState?.predictedFailureProb ?? p?.failureProbability;
      return {
        title: `${m.equipmentId} — ${m.name}`,
        status: m.digitalTwinState?.operatingStatus || m.status,
        healthScore: `${m.healthScore}%`,
        failureProbability: prob !== null && prob !== undefined ? `${(prob * 100).toFixed(1)}%` : 'UNAVAILABLE (Run ML Inference)',
        predictedFault: p?.predictedFailureType || 'None',
        sourceType: p?.sourceType || 'TELEMETRY_DERIVED',
      };
    });

    return {
      answer,
      data: ranked,
      structuredCards,
      suggestedAction: { label: 'Run What-If Simulation', route: '/what-if', targetEquipmentId: top.equipmentId },
    };
  }

  // 2. Production impact & bottleneck queries
  if (
    queryLower.includes('affect') ||
    queryLower.includes('factory output') ||
    queryLower.includes('bottleneck') ||
    queryLower.includes('throughput') ||
    queryLower.includes('downstream') ||
    queryLower.includes('upstream')
  ) {
    const analysis = await runProductionLineAnalysis('LINE-A-01', false);
    if (analysis.status === 'UNAVAILABLE') {
      return {
        answer: `Production impact analysis is currently UNAVAILABLE because the Python NetworkX intelligence service could not be reached (${analysis.reason}).`,
      };
    }

    const s = analysis.summary;
    const answer = `Root bottleneck on ${analysis.lineCode} is ${s.rootBottleneckEquipmentId}: ${s.rootBottleneckReason} Actual line throughput is ${s.actualThroughputPerHour} u/hr (vs ${s.nominalThroughputPerHour} u/hr nominal, loss ${s.productionLossUnits} units/hr). Affected upstream: ${s.affectedUpstream.join(', ') || 'None'}; downstream: ${s.affectedDownstream.join(', ') || 'None'}.`;

    const structuredCards = analysis.machines.map((m: any) => ({
      title: `${m.equipmentId} (${m.roleClassification})`,
      operatingStatus: m.operatingStatus,
      capacity: `${m.intrinsicCapacityPerHour} / ${m.nominalCapacityPerHour} u/hr`,
      utilization: `${m.utilizationPct}%`,
      blockingSec: `${m.blockingDurationSec}s`,
      starvationSec: `${m.starvationDurationSec}s`,
      oee: m.oeePct !== null ? `${m.oeePct}%` : 'N/A',
    }));

    return { answer, data: analysis, structuredCards };
  }

  // 3. What-if simulation, compliant alternatives, rejected scenarios
  if (
    queryLower.includes('what happens') ||
    queryLower.includes('maintenance now') ||
    queryLower.includes('compliant') ||
    queryLower.includes('reject') ||
    queryLower.includes('scenario') ||
    queryLower.includes('alternative') ||
    queryLower.includes('simulat')
  ) {
    const latestRun = await prisma.simulationRun.findFirst({
      orderBy: { createdAt: 'desc' },
      include: {
        scenarios: { orderBy: [{ isCompliant: 'desc' }, { rank: 'asc' }] },
        recommendations: true,
      },
    });

    if (!latestRun) {
      return {
        answer: 'No What-If simulation run has been executed yet. Open the What-If Simulation Laboratory to run a seeded SimPy comparison across all 7 operational scenarios without modifying live factory state.',
        suggestedAction: { label: 'Open What-If Lab', route: '/what-if' },
      };
    }

    const compliant = latestRun.scenarios.filter((s) => s.isCompliant);
    const rejected = latestRun.scenarios.filter((s) => !s.isCompliant);
    const top = compliant[0];

    const answer = `Latest SimPy simulation (${latestRun.horizonHours}h horizon, seed ${latestRun.seed}) evaluated ${latestRun.scenarios.length} scenarios: ${compliant.length} compliant and ${rejected.length} rejected by mandatory safety/contract gates. ${
      top
        ? `Top recommendation: ${top.scenarioLabel} (${top.throughputMean} u/hr [${top.throughputMin}–${top.throughputMax}], est. cost $${top.estimatedCostUsd}, composite score ${top.compositeScore}/100).`
        : 'No compliant alternative found — authorized human intervention required.'
    }`;

    const structuredCards = latestRun.scenarios.map((s) => ({
      title: `${s.scenarioLabel}`,
      compliance: s.isCompliant ? 'COMPLIANT' : 'REJECTED',
      rank: s.rank ? `#${s.rank} (Score ${s.compositeScore})` : 'Disqualified',
      throughput: `${s.throughputMean} u/hr (${s.throughputMin}-${s.throughputMax})`,
      estimatedCost: `$${s.estimatedCostUsd}`,
      reason: s.isCompliant ? s.complianceSummary : s.rejectionReason,
    }));

    return { answer, data: latestRun, structuredCards };
  }

  // 4. Outcome verification queries ("Did the recommended maintenance action work?")
  if (
    queryLower.includes('work') ||
    queryLower.includes('outcome') ||
    queryLower.includes('recover') ||
    (queryLower.includes('verif') && !queryLower.includes('audit') && !queryLower.includes('chain') && !queryLower.includes('hash'))
  ) {
    const verifications = await prisma.outcomeVerification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        equipment: { select: { equipmentId: true, name: true } },
        maintenanceAction: true,
      },
    });

    if (verifications.length === 0) {
      return {
        answer: 'No maintenance outcome verifications have been recorded yet. Approve and execute a simulated maintenance action first, then evaluate it after the observation window.',
      };
    }

    const latest = verifications[0];
    const answer = `Latest outcome verification for ${latest.equipment.equipmentId} (${latest.maintenanceAction.actionType}): ${latest.verificationStatus}. ${latest.evidenceSummary}`;
    const structuredCards = verifications.map((v) => ({
      title: `${v.equipment.equipmentId} — ${v.maintenanceAction.actionType}`,
      status: v.verificationStatus,
      tolerance: `±${v.tolerancePct}%`,
      evidence: v.evidenceSummary,
    }));

    return { answer, data: verifications, structuredCards };
  }

  // 5. Payment hold / invoice freeze queries (CLAUSEGUARD preserved)
  if (queryLower.includes('payment') || queryLower.includes('hold') || queryLower.includes('freeze') || queryLower.includes('invoice')) {
    const holds = await prisma.paymentHold.findMany({
      include: {
        invoice: { include: { vendor: true } },
        equipment: true,
        violation: { include: { clause: true } },
        adjudicationDecisions: true,
      },
      orderBy: { frozenAt: 'desc' },
      take: 10,
    });

    const activeHoldsCount = holds.filter((h) => ['ON_HOLD', 'Frozen'].includes(h.status)).length;
    const answer = `Retrieved ${holds.length} payment hold record(s) (${activeHoldsCount} currently ON_HOLD / Frozen). Financial holds require an actual qualifying contractual violation with paymentHoldOnBreach enabled—never triggered solely by ML failure probability.`;

    const structuredCards = holds.map((h) => ({
      title: `Invoice #${h.invoice.invoiceNumber} (${h.invoice.vendor.name})`,
      status: h.status,
      amount: `$${h.amount.toLocaleString()}`,
      reason: h.reason,
      violatedClause: h.violation?.clause ? `Clause (Page ${h.violation.clause.sourcePage}): ${h.violation.clause.category}` : 'Contractual Violation',
      equipment: `Asset ${h.equipment.equipmentId}`,
      time: h.frozenAt.toLocaleString(),
    }));

    return { answer, data: holds, structuredCards };
  }

  // 6. Clause extraction & human-in-the-loop queries
  if (queryLower.includes('clause') || queryLower.includes('contract') || queryLower.includes('rule') || queryLower.includes('ambiguity')) {
    const clauses = await prisma.extractedClause.findMany({
      include: { equipment: true, contract: true },
    });
    const confirmedCount = clauses.filter((c) => c.status === 'confirmed').length;
    const pendingCount = clauses.filter((c) => c.status === 'pending_review').length;

    const answer = `TwinSense Governance enforces ${confirmedCount} confirmed contractual/safety rules across factory and crane assets, with ${pendingCount} ambiguous rule(s) awaiting Human-in-the-Loop review.`;
    const structuredCards = clauses.slice(0, 10).map((c) => ({
      title: `${c.equipment.equipmentId}: ${c.category} (Page ${c.sourcePage})`,
      excerpt: c.rawClauseText || c.rawText,
      confidenceScore: `${(c.confidenceScore * 100).toFixed(0)}%`,
      status: c.status,
      ambiguityFlag: c.ambiguityFlag ? 'Flagged for Human Review' : 'Clear',
    }));

    return { answer, data: clauses, structuredCards };
  }

  // 7. Audit trail / SHA-256 verification queries
  if (queryLower.includes('audit') || queryLower.includes('hash') || queryLower.includes('chain') || queryLower.includes('tamper') || queryLower.includes('verify')) {
    const verification = await AuditChainService.verifyChain();
    const recentLogs = await prisma.auditLog.findMany({ orderBy: { timestamp: 'desc' }, take: 6 });

    const answer = `TwinSense SHA-256 audit chain integrity check: ${verification.isValid ? 'VERIFIED INTACT (Tamper-Evident)' : 'TAMPER DETECTED'}. Evaluated ${verification.totalEntries} hash-chained entries across telemetry, ML predictions, simulations, approvals, outcomes, and financial holds.`;
    const structuredCards = recentLogs.map((l) => ({
      title: `${l.action} (${l.environment || 'system'})`,
      ruleViolated: l.ruleViolated || 'N/A',
      currentHash: `${l.currentHash?.slice(0, 16)}...`,
      previousHash: `${l.previousHash?.slice(0, 16)}...`,
      timestamp: l.timestamp.toLocaleString(),
    }));

    return { answer, data: { verification, recentLogs }, structuredCards };
  }

  // Default grounded summary
  const [mfgCount, confirmedRules, activeHolds, simCount] = await Promise.all([
    prisma.equipment.count({ where: { environment: 'manufacturing' } }),
    prisma.extractedClause.count({ where: { status: 'confirmed' } }),
    prisma.paymentHold.count({ where: { status: { in: ['ON_HOLD', 'Frozen'] } } }),
    prisma.simulationRun.count(),
  ]);

  return {
    answer: `TwinSense Grounded Intelligence Assistant active: monitoring ${mfgCount} manufacturing machines (CNC-001, ASM-001, PKG-001) + CRANE-MAX-101, enforcing ${confirmedRules} confirmed compliance rules, ${activeHolds} active invoice holds, and ${simCount} recorded SimPy simulation runs. Ask about failure risk, bottlenecks, what-if scenarios, outcome verification, payment holds, or SHA-256 audit verification.`,
  };
}

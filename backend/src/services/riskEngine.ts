import prisma from '../db/client';

export interface ExplainableRiskFactors {
  formula: string;
  severityComponent: { raw: number; weight: number; contribution: number; description: string };
  durationComponent: { raw: number; weight: number; contribution: number; description: string };
  historicalFreqComponent: { raw: number; weight: number; contribution: number; description: string };
  contractTierComponent: { raw: number; weight: number; contribution: number; description: string };
  totalScore: number;
}

export interface RiskScoreResult {
  score: number;
  category: 'Low' | 'Medium' | 'High' | 'Critical';
  explainableBreakdown: ExplainableRiskFactors;
}

export async function calculateAndStoreRisk(equipmentId: string, currentBreachSeverity?: string): Promise<RiskScoreResult> {
  const equipment = await prisma.equipment.findUnique({
    where: { id: equipmentId },
    include: {
      telemetries: { orderBy: { timestamp: 'desc' }, take: 10 },
      violations: { orderBy: { timestamp: 'desc' }, take: 20 },
    }
  });

  if (!equipment) {
    throw new Error(`Equipment ${equipmentId} not found`);
  }

  // 1. Severity Component (35% weight)
  let severityRaw = 20;
  if (currentBreachSeverity === 'Critical') severityRaw = 100;
  else if (currentBreachSeverity === 'High') severityRaw = 75;
  else if (currentBreachSeverity === 'Medium') severityRaw = 50;
  else if (equipment.violations.length > 0) {
    const lastVio = equipment.violations[0];
    severityRaw = lastVio.severity === 'Critical' ? 95 : lastVio.severity === 'High' ? 70 : 40;
  }
  const severityContribution = Math.round(severityRaw * 0.35);

  // 2. Duration / Sustained Deviation Component (25% weight)
  const recentBreaches = equipment.violations.filter(v => 
    new Date().getTime() - new Date(v.timestamp).getTime() < 3600 * 1000 * 24
  );
  const durationRaw = Math.min(recentBreaches.length * 25 + 15, 100);
  const durationContribution = Math.round(durationRaw * 0.25);

  // 3. Historical Breach Frequency Component (20% weight)
  const totalViolations = equipment.violations.length;
  const historicalRaw = Math.min(totalViolations * 12, 100);
  const historicalContribution = Math.round(historicalRaw * 0.20);

  // 4. Contract Severity Tier Component (20% weight)
  const strictRuleCount = await prisma.extractedClause.count({
    where: { equipmentId, isStrict: true, status: 'confirmed' }
  });
  const contractTierRaw = Math.min(strictRuleCount * 25 + 25, 100);
  const contractTierContribution = Math.round(contractTierRaw * 0.20);

  // Total Score (0 - 100)
  const finalScore = Math.min(100, Math.max(0, severityContribution + durationContribution + historicalContribution + contractTierContribution));

  let category: 'Low' | 'Medium' | 'High' | 'Critical' = 'Low';
  if (finalScore >= 75) category = 'Critical';
  else if (finalScore >= 50) category = 'High';
  else if (finalScore >= 25) category = 'Medium';

  const explainableBreakdown: ExplainableRiskFactors = {
    formula: 'RiskScore = (Severity * 0.35) + (Duration * 0.25) + (HistoricalFreq * 0.20) + (ContractTier * 0.20)',
    severityComponent: { raw: severityRaw, weight: 0.35, contribution: severityContribution, description: 'Magnitude & safety impact of rule deviation' },
    durationComponent: { raw: durationRaw, weight: 0.25, contribution: durationContribution, description: 'Sustained duration & recurrence window' },
    historicalFreqComponent: { raw: historicalRaw, weight: 0.20, contribution: historicalContribution, description: 'Asset lifetime violation count & operator rating' },
    contractTierComponent: { raw: contractTierRaw, weight: 0.20, contribution: contractTierContribution, description: 'Strictest active contract clause tier weight' },
    totalScore: finalScore,
  };

  // Update current equipment risk
  await prisma.equipment.update({
    where: { id: equipmentId },
    data: { currentRisk: finalScore, riskCategory: category }
  });

  return {
    score: finalScore,
    category,
    explainableBreakdown,
  };
}


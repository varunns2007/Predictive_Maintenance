import prisma from '../db/client';
import { AuditChainService } from './auditChainService';

export async function processAgenticQuery(userPrompt: string): Promise<{ answer: string; data?: any; structuredCards?: any[] }> {
  const queryLower = userPrompt.toLowerCase();

  const crane = await prisma.equipment.findFirst({
    where: { OR: [{ equipmentId: 'CRANE-MAX-101' }, { type: 'Tower Crane' }] },
    include: { vendor: true, operator: true }
  });

  // 1. Payment hold / invoice freeze queries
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

    const activeHoldsCount = holds.filter(h => ['ON_HOLD', 'Frozen'].includes(h.status)).length;
    const answer = `Retrieved ${holds.length} payment hold record(s) (${activeHoldsCount} currently ON_HOLD / Frozen). Payments to vendor ${crane?.vendor?.name || 'Titan Heavy Machinery'} are automatically held whenever live telemetry breaches active contract rules (e.g. 10,000kg load limit in Clause 4.1).`;

    const structuredCards = holds.map(h => ({
      title: `Invoice #${h.invoice.invoiceNumber} (${h.invoice.vendor.name})`,
      status: h.status,
      amount: `$${h.amount.toLocaleString()}`,
      reason: h.reason,
      violatedClause: h.violation?.clause ? `Clause 4.1 (Source Page ${h.violation.clause.sourcePage}): ${h.violation.clause.category}` : 'Contractual Violation',
      equipment: `Asset ${h.equipment.equipmentId}`,
      time: h.frozenAt.toLocaleString(),
    }));

    return { answer, data: holds, structuredCards };
  }

  // 2. Clause extraction & human-in-the-loop queries
  if (queryLower.includes('clause') || queryLower.includes('contract') || queryLower.includes('extraction') || queryLower.includes('rule') || queryLower.includes('ambiguity')) {
    const clauses = await prisma.extractedClause.findMany({
      include: { equipment: true, violations: true, contract: true },
    });

    const confirmedCount = clauses.filter(c => c.status === 'confirmed').length;
    const pendingCount = clauses.filter(c => c.status === 'pending_review').length;

    const answer = `ClauseGuard has extracted ${clauses.length} rule clauses from contract ${clauses[0]?.contract?.contractNumber || 'CTR-CRANE-2026-01'}. ${confirmedCount} confirmed rules are actively enforced, while ${pendingCount} ambiguous rules are pending Human-in-the-Loop review.`;

    const structuredCards = clauses.map(c => ({
      title: `${c.category} Clause (Page ${c.sourcePage})`,
      excerpt: c.rawClauseText || c.rawText,
      confidenceScore: `${(c.confidenceScore * 100).toFixed(0)}%`,
      status: c.status,
      ambiguityFlag: c.ambiguityFlag ? 'Flagged for Human Review' : 'Clear',
      enforcement: c.paymentHoldOnBreach ? 'Automated Payment Hold' : 'Log Only',
    }));

    return { answer, data: clauses, structuredCards };
  }

  // 3. Audit trail / SHA-256 verification queries
  if (queryLower.includes('audit') || queryLower.includes('hash') || queryLower.includes('chain') || queryLower.includes('tamper') || queryLower.includes('verify')) {
    const verification = await AuditChainService.verifyChain();
    const recentLogs = await prisma.auditLog.findMany({
      orderBy: { timestamp: 'desc' },
      take: 5,
    });

    const answer = `ClauseGuard audit trail integrity check: ${verification.isValid ? 'VERIFIED INTACT (100% Tamper-Evident)' : 'TAMPER DETECTED'}. Evaluated ${verification.totalEntries} hash-chained entries connecting telemetry readings -> clause breaches -> risk scores -> invoice holds.`;

    const structuredCards = recentLogs.map(l => ({
      title: `Audit Entry #${l.id.slice(0, 8)} (${l.action})`,
      action: l.action,
      ruleViolated: l.ruleViolated || 'N/A',
      currentHash: `${l.currentHash?.slice(0, 16)}...`,
      previousHash: `${l.previousHash?.slice(0, 16)}...`,
      timestamp: l.timestamp.toLocaleString(),
    }));

    return { answer, data: { verification, recentLogs }, structuredCards };
  }

  // Generic summary response
  const confirmedRules = await prisma.extractedClause.count({ where: { status: 'confirmed' } });
  const activeHolds = await prisma.paymentHold.count({ where: { status: { in: ['ON_HOLD', 'Frozen'] } } });

  const answer = `ClauseGuard AI Assistant ready. Currently enforcing ${confirmedRules} active contract rules across Asset ${crane?.equipmentId || 'CRANE-MAX-101'}. ${activeHolds} vendor invoice payment holds active with cryptographic SHA-256 audit logs.`;

  return { answer };
}


import { Request, Response } from 'express';
import prisma from '../db/client';
import { AuditChainService } from '../services/auditChainService';

/**
 * Get all extracted clauses with status and ambiguity filters
 */
export async function getClauses(req: Request, res: Response) {
  try {
    const { status, equipmentId } = req.query;

    const whereClause: any = {};
    if (status && typeof status === 'string') {
      whereClause.status = status;
    }
    if (equipmentId && typeof equipmentId === 'string') {
      whereClause.equipmentId = equipmentId;
    }

    const clauses = await prisma.extractedClause.findMany({
      where: whereClause,
      include: {
        equipment: {
          select: { equipmentId: true, name: true }
        },
        contract: {
          select: { contractNumber: true, title: true }
        }
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ success: true, clauses });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Human-in-the-Loop (HITL) Confirmation:
 * Compliance officer confirms or edits parsed condition parameters to activate the rule.
 */
export async function confirmClause(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { parsedCondition, isStrict, paymentHoldOnBreach, reviewerName } = req.body;

    const clause = await prisma.extractedClause.findUnique({
      where: { id },
    });

    if (!clause) {
      return res.status(404).json({ success: false, error: 'Extracted clause not found.' });
    }

    const updatedClause = await prisma.extractedClause.update({
      where: { id },
      data: {
        status: 'confirmed',
        ambiguityFlag: false,
        version: clause.version + 1,
        parsedCondition: parsedCondition ? JSON.stringify(parsedCondition) : clause.parsedCondition,
        isStrict: isStrict !== undefined ? isStrict : clause.isStrict,
        paymentHoldOnBreach: paymentHoldOnBreach !== undefined ? paymentHoldOnBreach : clause.paymentHoldOnBreach,
      },
    });

    // Hash-Chained Audit Trail Logging
    await AuditChainService.createAuditEntry({
      equipmentId: clause.equipmentId,
      action: 'CLAUSE_CONFIRMED',
      ruleViolated: clause.category,
      operator: reviewerName || 'Compliance Officer',
      detailsJson: JSON.stringify({
        clauseId: clause.id,
        category: clause.category,
        previousStatus: clause.status,
        newStatus: 'confirmed',
        parsedCondition: updatedClause.parsedCondition,
      }),
    });

    return res.json({
      success: true,
      message: `Clause '${clause.category}' confirmed and activated into live compliance engine.`,
      clause: updatedClause,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

/**
 * Human-in-the-Loop Rejection:
 * Dismisses an ambiguous or invalid extracted clause.
 */
export async function rejectClause(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { reason, reviewerName } = req.body;

    const clause = await prisma.extractedClause.findUnique({ where: { id } });
    if (!clause) {
      return res.status(404).json({ success: false, error: 'Extracted clause not found.' });
    }

    const updatedClause = await prisma.extractedClause.update({
      where: { id },
      data: { status: 'rejected' },
    });

    // Hash-Chained Audit Trail Logging
    await AuditChainService.createAuditEntry({
      equipmentId: clause.equipmentId,
      action: 'CLAUSE_REJECTED',
      ruleViolated: clause.category,
      operator: reviewerName || 'Compliance Officer',
      detailsJson: JSON.stringify({
        clauseId: clause.id,
        reason: reason || 'Dismissed during human-in-the-loop review',
      }),
    });

    return res.json({
      success: true,
      message: `Clause '${clause.category}' rejected and deactivated.`,
      clause: updatedClause,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
}

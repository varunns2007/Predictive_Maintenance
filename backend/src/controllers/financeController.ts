import { Request, Response } from 'express';
import prisma from '../db/client';
import { adjudicatePaymentHold } from '../services/financeGovernance';
import { AuditChainService } from '../services/auditChainService';

export async function getPayments(req: Request, res: Response) {
  try {
    const invoices = await prisma.invoice.findMany({
      include: {
        vendor: true,
        equipment: true,
        paymentHolds: {
          include: {
            violation: {
              include: { clause: true }
            },
            adjudicationDecisions: true,
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const paymentHolds = await prisma.paymentHold.findMany({
      include: {
        invoice: { include: { vendor: true } },
        equipment: true,
        violation: {
          include: { clause: true }
        },
        adjudicationDecisions: true,
      },
      orderBy: { frozenAt: 'desc' }
    });

    res.json({ invoices, paymentHolds });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function freezePayment(req: Request, res: Response) {
  try {
    const { invoiceId, reason, reviewer } = req.body;
    const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    const hold = await prisma.paymentHold.create({
      data: {
        invoiceId,
        equipmentId: invoice.equipmentId || '',
        status: 'ON_HOLD',
        reason: reason || 'Manual Risk Hold initiated by Finance Officer',
        amount: invoice.amount,
        reviewer: reviewer || 'Finance Manager',
      }
    });

    await prisma.invoice.update({
      where: { id: invoiceId },
      data: { status: 'ON_HOLD' }
    });

    await AuditChainService.createAuditEntry({
      equipmentId: invoice.equipmentId || undefined,
      action: 'PAYMENT_FROZEN',
      ruleViolated: 'Manual Finance Hold',
      operator: reviewer || 'Finance Officer',
      detailsJson: JSON.stringify({ invoiceId, amount: invoice.amount, reason }),
    });

    res.status(201).json(hold);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function adjudicatePayment(req: Request, res: Response) {
  try {
    const { holdId, decision, justification, reviewerId } = req.body;

    if (!holdId || !decision || !justification) {
      return res.status(400).json({ error: 'holdId, decision, and justification are required.' });
    }

    const result = await adjudicatePaymentHold(holdId, reviewerId || 'Adjudicator', decision, justification);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
}

export async function verifyAuditChain(req: Request, res: Response) {
  try {
    const verification = await AuditChainService.verifyChain();
    return res.json({ success: true, verification });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
}


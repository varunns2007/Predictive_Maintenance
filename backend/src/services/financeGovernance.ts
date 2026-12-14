import prisma from '../db/client';
import { AuditChainService } from './auditChainService';

export async function handleFinancialGovernance(equipmentId: string, violationId: string, reason: string) {
  const equipment = await prisma.equipment.findUnique({
    where: { id: equipmentId },
    include: { vendor: true }
  });

  if (!equipment) return;

  // Find any pending or under review invoices for this equipment or vendor
  const pendingInvoices = await prisma.invoice.findMany({
    where: {
      OR: [
        { equipmentId: equipment.id },
        { vendorId: equipment.vendorId || '' }
      ],
      status: { in: ['Pending', 'Under Review', 'Payable'] }
    }
  });

  for (const invoice of pendingInvoices) {
    const existingHold = await prisma.paymentHold.findFirst({
      where: {
        OR: [
          { invoiceId: invoice.id },
          { violationId }
        ]
      }
    });

    if (!existingHold) {
      // Create payment hold
      const hold = await prisma.paymentHold.create({
        data: {
          invoiceId: invoice.id,
          equipmentId: equipment.id,
          violationId,
          status: 'ON_HOLD',
          reason: `Automated Hold: Severe clause breach on Asset ${equipment.equipmentId}. ${reason}`,
          amount: invoice.amount,
          reviewer: 'ClauseGuard Enforcement Engine',
        }
      });

      // Update invoice status to ON_HOLD
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: 'ON_HOLD' }
      });

      // SHA-256 Hash Chained Audit Entry
      await AuditChainService.createAuditEntry({
        equipmentId: equipment.id,
        violationId,
        action: 'PAYMENT_FROZEN',
        ruleViolated: 'Contractual Compliance Financial Hold',
        sensorValue: 'High Severity Breach',
        operator: 'Automated Financial Enforcement Engine',
        riskScore: equipment.currentRisk,
        detailsJson: JSON.stringify({
          holdId: hold.id,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          amount: invoice.amount,
          vendorName: equipment.vendor?.name,
          reason,
        })
      });

      // Notification
      await prisma.notification.create({
        data: {
          title: `INVOICE HELD: ${invoice.invoiceNumber}`,
          message: `Payment of $${invoice.amount.toLocaleString()} frozen due to severe clause breach on ${equipment.equipmentId}.`,
          type: 'danger',
        }
      });
    }
  }
}

/**
 * Adjudicate Payment Hold (Human-in-the-Loop Review):
 * Finance or Insurance Reviewer upholds freeze, releases payment, or requests evidence.
 */
export async function adjudicatePaymentHold(
  holdId: string,
  reviewerId: string,
  decision: 'UPHELD' | 'RELEASED' | 'MORE_EVIDENCE_REQUESTED',
  justification: string
) {
  const hold = await prisma.paymentHold.findUnique({
    where: { id: holdId },
    include: { invoice: true, equipment: true, violation: true }
  });

  if (!hold) throw new Error(`Payment hold ${holdId} not found`);

  // 1. Record Adjudication Decision
  const adjDecision = await prisma.adjudicationDecision.create({
    data: {
      paymentHoldId: holdId,
      reviewerId: reviewerId || 'Compliance Adjudicator',
      decision,
      justification,
    }
  });

  // 2. Update status based on decision
  let newHoldStatus = hold.status;
  let newInvoiceStatus = hold.invoice.status;

  if (decision === 'RELEASED') {
    newHoldStatus = 'Released';
    newInvoiceStatus = 'Approved';
  } else if (decision === 'UPHELD') {
    newHoldStatus = 'Upheld';
    newInvoiceStatus = 'ON_HOLD';
  } else if (decision === 'MORE_EVIDENCE_REQUESTED') {
    newHoldStatus = 'Under Review';
    newInvoiceStatus = 'Under Review';
  }

  const updatedHold = await prisma.paymentHold.update({
    where: { id: holdId },
    data: {
      status: newHoldStatus,
      reviewer: reviewerId,
      releasedAt: decision === 'RELEASED' ? new Date() : undefined,
    }
  });

  await prisma.invoice.update({
    where: { id: hold.invoiceId },
    data: { status: newInvoiceStatus }
  });

  // 3. Cryptographic SHA-256 Audit Trail Record
  const validUser = reviewerId
    ? await prisma.user.findFirst({ where: { OR: [{ id: reviewerId }, { name: reviewerId }] }, select: { id: true } })
    : null;

  await AuditChainService.createAuditEntry({
    equipmentId: hold.equipmentId,
    violationId: hold.violationId || undefined,
    userId: validUser?.id,
    action: 'ADJUDICATION_SUBMITTED',
    ruleViolated: `Payment Adjudication (${decision})`,
    operator: reviewerId,
    detailsJson: JSON.stringify({
      adjudicationId: adjDecision.id,
      holdId,
      invoiceNumber: hold.invoice.invoiceNumber,
      decision,
      justification,
    })
  });

  return { hold: updatedHold, decision: adjDecision };
}

export async function releasePaymentHold(holdId: string, reviewerName: string, notes?: string) {
  const result = await adjudicatePaymentHold(holdId, reviewerName, 'RELEASED', notes || 'Payment released by reviewer');
  return result.hold;
}



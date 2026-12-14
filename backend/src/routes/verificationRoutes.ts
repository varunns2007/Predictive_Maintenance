import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import prisma from '../db/client';
import { verifyMaintenanceOutcome } from '../services/outcomeVerificationService';
import { AuditChainService } from '../services/auditChainService';
import { ENV } from '../config/env';

const router = Router();

// GET /api/verifications
router.get('/verifications', async (_req: Request, res: Response) => {
  try {
    const items = await prisma.outcomeVerification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: {
        equipment: { select: { equipmentId: true, name: true, healthScore: true } },
        maintenanceAction: {
          include: {
            recommendation: true,
          },
        },
      },
    });
    res.json(items);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/verifications/:id/evaluate
router.post('/verifications/:id/evaluate', async (req: Request, res: Response) => {
  try {
    const evaluator = req.body?.evaluator || 'TwinSense Outcome Verifier';
    const result = await verifyMaintenanceOutcome(req.params.id, evaluator);
    res.json({ success: true, verification: result });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/audit/checkpoint - Creates a signed HMAC-SHA256 checkpoint entry on top of the tamper-evident hash chain
router.post('/audit/checkpoint', async (_req: Request, res: Response) => {
  try {
    const chain = await AuditChainService.verifyChain();
    const secret = process.env.AUDIT_CHECKPOINT_SECRET || ENV.JWT_SECRET;
    const payload = `${chain.latestHash || 'EMPTY'}|${chain.totalEntries || 0}|${chain.verifiedAt}`;
    const signature = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    const entry = await AuditChainService.createAuditEntry({
      action: 'SIGNED_AUDIT_CHECKPOINT',
      ruleViolated: chain.isValid ? 'CHAIN_VERIFIED' : 'CHAIN_BROKEN',
      sensorValue: `entries=${chain.totalEntries || 0}`,
      operator: 'Cryptographic Checkpoint Authority',
      checkpointSignature: signature,
      detailsJson: JSON.stringify({ chain, signatureAlgorithm: 'HMAC-SHA256' }),
    });

    res.status(201).json({
      success: true,
      checkpointId: entry.id,
      signature,
      note: 'SHA-256 hash chain provides tamper evidence; HMAC checkpoint enables independent external signature verification.',
      chain,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;

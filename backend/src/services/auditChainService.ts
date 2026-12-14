import prisma from '../db/client';
import crypto from 'crypto';

const GENESIS_HASH = 'GENESIS_HASH_0000000000000000000000000000000000000000000000000000000000000000';
let writeQueue: Promise<unknown> = Promise.resolve();

export interface CreateAuditEntryInput {
  equipmentId?: string;
  violationId?: string;
  userId?: string;
  environment?: string;
  checkpointSignature?: string;
  action: string; // TELEMETRY_INGEST, STRICTEST_VIOLATION_DETECTED, PAYMENT_FROZEN, PAYMENT_RELEASED, CLAUSE_CONFIRMED, CLAUSE_REJECTED, ADJUDICATION_SUBMITTED
  ruleViolated?: string;
  sensorValue?: string;
  operator?: string;
  location?: string;
  riskScore?: number;
  detailsJson?: string;
}

export class AuditChainService {
  /**
   * Appends an immutable, hash-chained log entry to the audit trail
   */
  static async createAuditEntry(input: CreateAuditEntryInput) {
    const task = writeQueue.then(async () => {
      // 1. Fetch latest log entry to get previous hash
      const latestEntry = await prisma.auditLog.findFirst({
        orderBy: { timestamp: 'desc' },
      });

      const previousHash = latestEntry?.currentHash || GENESIS_HASH;
      const nowMs = Date.now();
      const monotonicMs = latestEntry
        ? Math.max(nowMs, new Date(latestEntry.timestamp).getTime() + 1)
        : nowMs;
      const timestamp = new Date(monotonicMs);
      const tempId = crypto.randomUUID();

      // 2. Compute deterministic SHA-256 hash of payload + previousHash
      const hashData = `${tempId}|${timestamp.toISOString()}|${input.action}|${input.ruleViolated || ''}|${input.sensorValue || ''}|${input.riskScore ?? ''}|${input.detailsJson || ''}|${previousHash}`;
      const currentHash = crypto.createHash('sha256').update(hashData).digest('hex');

      // 3. Save entry to DB
      return prisma.auditLog.create({
        data: {
          id: tempId,
          timestamp,
          equipmentId: input.equipmentId,
          violationId: input.violationId,
          userId: input.userId,
          environment: input.environment,
          checkpointSignature: input.checkpointSignature,
          action: input.action,
          ruleViolated: input.ruleViolated,
          sensorValue: input.sensorValue,
          operator: input.operator,
          location: input.location,
          riskScore: input.riskScore,
          detailsJson: input.detailsJson,
          previousHash,
          currentHash,
        },
      });
    });

    writeQueue = task.catch(() => undefined);
    return task;
  }

  /**
   * Verifies the cryptographic integrity of the entire audit chain
   */
  static async verifyChain() {
    const logs = await prisma.auditLog.findMany({
      orderBy: { timestamp: 'asc' },
    });

    if (logs.length === 0) {
      return { isValid: true, count: 0, message: 'Audit chain is empty.' };
    }

    let expectedPrevHash = GENESIS_HASH;
    let tamperDetected = false;
    let brokenEntryId: string | null = null;

    for (let i = 0; i < logs.length; i++) {
      const log = logs[i];

      // Check if previous hash matches expected
      if (log.previousHash && log.previousHash !== expectedPrevHash) {
        tamperDetected = true;
        brokenEntryId = log.id;
        break;
      }

      // Recalculate current hash
      const hashData = `${log.id}|${new Date(log.timestamp).toISOString()}|${log.action}|${log.ruleViolated || ''}|${log.sensorValue || ''}|${log.riskScore ?? ''}|${log.detailsJson || ''}|${log.previousHash || ''}`;
      const recalculatedHash = crypto.createHash('sha256').update(hashData).digest('hex');

      if (log.currentHash && log.currentHash !== recalculatedHash) {
        tamperDetected = true;
        brokenEntryId = log.id;
        break;
      }

      expectedPrevHash = log.currentHash || expectedPrevHash;
    }

    return {
      isValid: !tamperDetected,
      totalEntries: logs.length,
      brokenEntryId,
      genesisHash: GENESIS_HASH,
      latestHash: logs[logs.length - 1]?.currentHash,
      verifiedAt: new Date().toISOString(),
    };
  }
}

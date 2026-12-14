import { Request, Response } from 'express';
import prisma from '../db/client';

export async function getViolations(req: Request, res: Response) {
  try {
    const { equipmentId, severity, type, limit } = req.query;

    const where: any = {};
    if (equipmentId) {
      const eq = await prisma.equipment.findFirst({
        where: { OR: [{ equipmentId: String(equipmentId) }, { id: String(equipmentId) }] }
      });
      if (eq) where.equipmentId = eq.id;
    }
    if (severity) where.severity = String(severity);
    if (type) where.type = String(type);

    const violations = await prisma.violation.findMany({
      where,
      include: {
        equipment: { include: { vendor: true } },
        operator: true,
        clause: true,
        paymentHold: true,
      },
      orderBy: { timestamp: 'desc' },
      take: limit ? parseInt(String(limit), 10) : 100,
    });

    res.json(violations);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

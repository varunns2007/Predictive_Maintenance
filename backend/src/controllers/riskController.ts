import { Request, Response } from 'express';
import prisma from '../db/client';

export async function getRiskScores(req: Request, res: Response) {
  try {
    const { equipmentId } = req.query;
    const where: any = {};
    if (equipmentId) where.equipmentId = String(equipmentId);

    const scores = await prisma.riskScore.findMany({
      where,
      include: { equipment: true },
      orderBy: { timestamp: 'desc' },
      take: 50,
    });

    res.json(scores);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

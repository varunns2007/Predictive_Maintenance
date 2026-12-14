import { Request, Response } from 'express';
import prisma from '../db/client';
import { evaluateCompliance } from '../services/complianceEngine';

export async function postTelemetry(req: Request, res: Response) {
  try {
    const payload = req.body;
    if (!payload.equipmentId) {
      return res.status(400).json({ error: 'equipmentId is required' });
    }

    const result = await evaluateCompliance(payload);
    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function getTelemetry(req: Request, res: Response) {
  try {
    const { equipmentId, limit } = req.query;

    const where: any = {};
    if (equipmentId) {
      const eq = await prisma.equipment.findFirst({
        where: { OR: [{ equipmentId: String(equipmentId) }, { id: String(equipmentId) }] }
      });
      if (eq) where.equipmentId = eq.id;
    }

    const telemetries = await prisma.telemetry.findMany({
      where,
      include: { equipment: true, operator: true },
      orderBy: { timestamp: 'desc' },
      take: limit ? parseInt(String(limit), 10) : 100,
    });

    res.json(telemetries);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

import { Request, Response } from 'express';
import prisma from '../db/client';

export async function getEquipment(req: Request, res: Response) {
  try {
    const { industry, status, risk, search } = req.query;

    const where: any = {};
    if (industry) where.industry = String(industry);
    if (status) where.status = String(status);
    if (risk) where.riskCategory = String(risk);
    if (search) {
      where.OR = [
        { equipmentId: { contains: String(search) } },
        { name: { contains: String(search) } },
        { type: { contains: String(search) } },
      ];
    }

    const equipments = await prisma.equipment.findMany({
      where,
      include: {
        vendor: true,
        operator: true,
        location: true,
        contracts: true,
        insurancePolicies: true,
        extractedClauses: true,
        telemetries: {
          orderBy: { timestamp: 'desc' },
          take: 1,
        },
        violations: {
          orderBy: { timestamp: 'desc' },
          take: 5,
        },
      },
      orderBy: { updatedAt: 'desc' }
    });

    res.json(equipments);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function getEquipmentById(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const equipment = await prisma.equipment.findUnique({
      where: { id },
      include: {
        vendor: true,
        operator: true,
        location: true,
        contracts: { include: { clauses: true } },
        insurancePolicies: { include: { clauses: true } },
        extractedClauses: true,
        telemetries: {
          orderBy: { timestamp: 'desc' },
          take: 50,
        },
        violations: {
          orderBy: { timestamp: 'desc' },
          take: 20,
        },
        riskScores: {
          orderBy: { timestamp: 'desc' },
          take: 20,
        },
        paymentHolds: true,
      }
    });

    if (!equipment) return res.status(404).json({ error: 'Equipment not found' });
    res.json(equipment);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function createEquipment(req: Request, res: Response) {
  try {
    const data = req.body;
    const newEquipment = await prisma.equipment.create({ data });
    res.status(201).json(newEquipment);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

export async function updateEquipment(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const updated = await prisma.equipment.update({
      where: { id },
      data: req.body,
    });
    res.json(updated);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

export async function deleteEquipment(req: Request, res: Response) {
  try {
    const { id } = req.params;
    await prisma.equipment.delete({ where: { id } });
    res.json({ message: 'Equipment deleted successfully' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

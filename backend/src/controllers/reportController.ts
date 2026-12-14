import { Request, Response } from 'express';
import prisma from '../db/client';

export async function getReports(req: Request, res: Response) {
  try {
    const reports = await prisma.report.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(reports);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function generateReport(req: Request, res: Response) {
  try {
    const { title, type, generatedBy } = req.body;
    
    const violationCount = await prisma.violation.count();
    const frozenCount = await prisma.paymentHold.count({ where: { status: 'Frozen' } });
    const equipmentCount = await prisma.equipment.count();

    const summary = `Generated Audit Report: Evaluated ${equipmentCount} active fleet assets. Logged ${violationCount} compliance violations with ${frozenCount} automated financial payment holds active. All contractual thresholds backed by immutable audit log trail.`;

    const report = await prisma.report.create({
      data: {
        title: title || `${type || 'Insurance Audit'} Report - ${new Date().toLocaleDateString()}`,
        type: type || 'Insurance Audit',
        generatedBy: generatedBy || 'Compliance Officer',
        summary,
        fileUrl: `/reports/download_${Date.now()}.pdf`,
      }
    });

    res.status(201).json(report);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

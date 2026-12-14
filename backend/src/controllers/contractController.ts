import { Request, Response } from 'express';
import prisma from '../db/client';
import { parsePdfClauses } from '../services/clauseParser';

export async function getContracts(req: Request, res: Response) {
  try {
    const contracts = await prisma.contract.findMany({
      include: { equipment: true, clauses: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(contracts);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function uploadContract(req: Request, res: Response) {
  try {
    const { equipmentId, contractNumber, title, vendorName, docType, simulatedText } = req.body;

    const equipment = await prisma.equipment.findFirst({
      where: { OR: [{ equipmentId }, { id: equipmentId }] }
    });

    if (!equipment) return res.status(404).json({ error: `Equipment ${equipmentId} not found` });

    let createdDoc;
    if (docType === 'InsurancePolicy') {
      createdDoc = await prisma.insurancePolicy.create({
        data: {
          policyNumber: contractNumber || `POL-${Math.floor(1000 + Math.random() * 9000)}`,
          insurer: vendorName || 'Global Industrial Underwriters',
          equipmentId: equipment.id,
          maxCoverage: 5000000,
          validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          pdfPath: req.file ? req.file.path : 'simulated_policy.pdf',
        }
      });
    } else {
      createdDoc = await prisma.contract.create({
        data: {
          contractNumber: contractNumber || `CTR-${Math.floor(1000 + Math.random() * 9000)}`,
          title: title || `${equipment.name} Operational Charter Contract`,
          equipmentId: equipment.id,
          vendorName: vendorName || equipment.vendorId || 'Heavy Machinery Vendor Co.',
          startDate: new Date(),
          endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
          pdfPath: req.file ? req.file.path : 'simulated_contract.pdf',
        }
      });
    }

    const textToParse = simulatedText || req.body.rawText || `Contract Clause: ${equipment.name} Maximum Load 10000 kg. Temperature 2°C to 8°C. Compressor ON continuously. Maximum vibration 4.5 mm/s. Maintenance interval mandatory.`;
    const clauses = await parsePdfClauses(equipment.id, textToParse, docType === 'InsurancePolicy' ? 'InsurancePolicy' : 'Contract', createdDoc.id);

    res.status(201).json({
      document: createdDoc,
      extractedClauses: clauses,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

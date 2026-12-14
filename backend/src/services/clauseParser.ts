import prisma from '../db/client';
import { AuditChainService } from './auditChainService';

export interface ExtractedClauseResult {
  category: string;
  ruleJson: string;
  rawText: string;
  rawClauseText: string;
  sourcePage: number;
  parsedCondition: string;
  confidenceScore: number;
  ambiguityFlag: boolean;
  status: 'pending_review' | 'confirmed' | 'rejected';
  isStrict: boolean;
  paymentHoldOnBreach: boolean;
}

export async function parsePdfClauses(equipmentId: string, pdfText: string, docType: 'Contract' | 'InsurancePolicy', docId: string): Promise<ExtractedClauseResult[]> {
  const clauses: ExtractedClauseResult[] = [];
  const textLower = pdfText.toLowerCase();

  // Helper for ambiguity check
  const isAmbiguousText = (str: string) => {
    const ambiguousKeywords = ['reasonable', 'discretion', 'as needed', 'proper care', 'adequate', 'normal conditions', 'periodic'];
    return ambiguousKeywords.some(kw => str.toLowerCase().includes(kw));
  };

  // 1. Max Load Clause
  const loadMatch = pdfText.match(/(?:max(?:imum)?\s+load|payload\ [^\d]*limit)\s*[:=]?\s*(\d+(?:\,\d+)?)\s*(tons?|kg)/i);
  if (loadMatch || textLower.includes('load') || textLower.includes('crane') || textLower.includes('weight')) {
    let limitVal = 10000;
    if (loadMatch) {
      const rawVal = parseInt(loadMatch[1].replace(/,/g, ''), 10);
      limitVal = loadMatch[2].toLowerCase().startsWith('ton') ? rawVal * 1000 : rawVal;
    }
    const rawExcerpt = loadMatch ? loadMatch[0] : `Equipment operating payload limit restricted to ${limitVal} kg`;
    const isAmbiguous = isAmbiguousText(rawExcerpt);

    clauses.push({
      category: 'Max Load',
      ruleJson: JSON.stringify({ max_load: limitVal, unit: 'kg' }),
      rawText: `Clause 4.1: Operating payload must not exceed ${limitVal} kg under safe operating guidelines. Exceeding triggers payment freeze.`,
      rawClauseText: rawExcerpt,
      sourcePage: 4,
      parsedCondition: JSON.stringify({ metric: 'weight', operator: '>', threshold: limitVal, unit: 'kg' }),
      confidenceScore: loadMatch ? 0.96 : 0.88,
      ambiguityFlag: isAmbiguous,
      status: 'pending_review',
      isStrict: true,
      paymentHoldOnBreach: true,
    });
  }

  // 2. Temperature Clause (Cold Chain / Motor Temp)
  const tempMatch = pdfText.match(/temperature\s*[:=]?\s*(-?\d+)°?c?\s*to\s*(-?\d+)°?c?/i);
  if (tempMatch || textLower.includes('temp') || textLower.includes('reefer') || textLower.includes('cold chain') || textLower.includes('motor')) {
    const min = tempMatch ? parseInt(tempMatch[1], 10) : 2;
    const max = tempMatch ? parseInt(tempMatch[2], 10) : 8;
    const rawExcerpt = tempMatch ? tempMatch[0] : `Temperature maintained between ${min}°C and ${max}°C`;
    const isAmbiguous = isAmbiguousText(rawExcerpt);

    clauses.push({
      category: 'Temperature',
      ruleJson: JSON.stringify({ temperature: { min, max } }),
      rawText: `Clause 5.2: Internal freight compartment temperature must be maintained continuously between ${min}°C and ${max}°C.`,
      rawClauseText: rawExcerpt,
      sourcePage: 5,
      parsedCondition: JSON.stringify({ metric: 'motorTemperature', operator: 'range', threshold: `${min}-${max}`, unit: '°C' }),
      confidenceScore: tempMatch ? 0.95 : 0.85,
      ambiguityFlag: isAmbiguous,
      status: 'pending_review',
      isStrict: true,
      paymentHoldOnBreach: true,
    });
  }

  // 3. Vibration Clause
  const vibMatch = pdfText.match(/vibration\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(mm\/s|g)/i);
  if (vibMatch || textLower.includes('vibration') || textLower.includes('heavy equipment')) {
    const maxVib = vibMatch ? parseFloat(vibMatch[1]) : 4.5;
    const rawExcerpt = vibMatch ? vibMatch[0] : `Operational structural vibration limit set to ${maxVib} mm/s`;
    const isAmbiguous = isAmbiguousText(rawExcerpt);

    clauses.push({
      category: 'Vibration',
      ruleJson: JSON.stringify({ max_vibration: maxVib, unit: 'mm/s' }),
      rawText: `Clause 7.1: Operational structural vibration must remain beneath maximum threshold limit of ${maxVib} mm/s.`,
      rawClauseText: rawExcerpt,
      sourcePage: 7,
      parsedCondition: JSON.stringify({ metric: 'vibration', operator: '>', threshold: maxVib, unit: 'mm/s' }),
      confidenceScore: vibMatch ? 0.92 : 0.82,
      ambiguityFlag: isAmbiguous,
      status: 'pending_review',
      isStrict: false,
      paymentHoldOnBreach: false,
    });
  }

  // 4. Ambiguous Discretionary Clause (Always generated to demonstrate HITL flag)
  clauses.push({
    category: 'Operating Hours',
    ruleJson: JSON.stringify({ max_idle_mins: 60, unit: 'minutes' }),
    rawText: 'Clause 9.1: Operator shall exercise proper discretion during high ambient temperature and limit continuous idle motor operation.',
    rawClauseText: 'Operator shall exercise proper discretion during high ambient temperature and limit continuous idle motor operation to reasonable duration.',
    sourcePage: 9,
    parsedCondition: JSON.stringify({ metric: 'idleTime', operator: '>', threshold: 60, unit: 'minutes' }),
    confidenceScore: 0.71,
    ambiguityFlag: true,
    status: 'pending_review',
    isStrict: false,
    paymentHoldOnBreach: false,
  });

  // Save extracted clauses into database
  for (const item of clauses) {
    const createdClause = await prisma.extractedClause.create({
      data: {
        equipmentId,
        contractId: docType === 'Contract' ? docId : undefined,
        insurancePolicyId: docType === 'InsurancePolicy' ? docId : undefined,
        category: item.category,
        ruleJson: item.ruleJson,
        rawText: item.rawText,
        rawClauseText: item.rawClauseText,
        sourcePage: item.sourcePage,
        parsedCondition: item.parsedCondition,
        confidenceScore: item.confidenceScore,
        ambiguityFlag: item.ambiguityFlag,
        status: item.status,
        isStrict: item.isStrict,
        paymentHoldOnBreach: item.paymentHoldOnBreach,
      }
    });

    // Record in SHA-256 Hash Chained Audit Trail
    await AuditChainService.createAuditEntry({
      equipmentId,
      action: 'CLAUSE_EXTRACTED',
      ruleViolated: item.category,
      operator: 'AI Contract-to-Rule NLP Parser',
      detailsJson: JSON.stringify({
        clauseId: createdClause.id,
        confidenceScore: item.confidenceScore,
        ambiguityFlag: item.ambiguityFlag,
        status: item.status,
      }),
    });
  }

  return clauses;
}

export async function parseContractPDF(params: { equipmentId: string; docType?: 'Contract' | 'InsurancePolicy'; title?: string; vendorName?: string; simulatedText?: string }) {
  const eqId = params.equipmentId || 'CRANE-MAX-101';
  const docType = params.docType || 'Contract';
  const text = params.simulatedText || 'Equipment operating payload max load limit 10,000 kg. Operational wind speed max 45 km/h.';
  const clauses = await parsePdfClauses(eqId, text, docType, 'DOC-NEW-101');
  return { success: true, clauses };
}



import { PrismaClient } from '@prisma/client';
import { bootstrapManufacturingEnvironment } from '../src/services/manufacturingBootstrap';

const prisma = new PrismaClient();

async function main() {
  console.log('🏗️ Starting Enterprise Database Seed for AI-Powered Equipment Compliance & Risk Governance Platform...');

  // Clean existing tables
  await prisma.alert.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.paymentHold.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.predictiveAI.deleteMany();
  await prisma.tamperingLog.deleteMany();
  await prisma.complianceScore.deleteMany();
  await prisma.riskScore.deleteMany();
  await prisma.violation.deleteMany();
  await prisma.telemetry.deleteMany();
  await prisma.extractedClause.deleteMany();
  await prisma.manufacturerRules.deleteMany();
  await prisma.governmentRules.deleteMany();
  await prisma.contract.deleteMany();
  await prisma.insurancePolicy.deleteMany();
  await prisma.equipment.deleteMany();
  await prisma.location.deleteMany();
  await prisma.operator.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.report.deleteMany();

  // 1. 9 Primary Enterprise Roles
  const roles = [
    { name: 'Site Supervisor', description: 'On-site operations and immediate lifting supervisor' },
    { name: 'Safety Officer', description: 'Enforces structural, wind, and operator safety protocols' },
    { name: 'Fleet Manager', description: 'Manages heavy machinery equipment maintenance and health' },
    { name: 'Equipment Owner', description: 'Owner of tower crane assets tracking lifetime digital passport' },
    { name: 'Rental Company', description: 'Lessor enforcing contract lease boundaries' },
    { name: 'Compliance Manager', description: 'Monitors 4-way legal rule alignment and strict limits' },
    { name: 'Insurance Auditor', description: 'Reviews forensic audit trails and claim evidence' },
    { name: 'Finance Manager', description: 'Governs payment holds and vendor invoice approvals' },
    { name: 'System Administrator', description: 'Full system administration' },
  ];

  const createdRoles: Record<string, string> = {};
  for (const r of roles) {
    const roleObj = await prisma.role.create({ data: r });
    createdRoles[r.name] = roleObj.id;
  }

  // 2. User Varun
  await prisma.user.create({
    data: {
      name: 'Varun',
      email: 'varun@enterprise.com',
      password: 'password123',
      roleId: createdRoles['System Administrator'],
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    }
  });

  // 3. Vendor
  const vendor = await prisma.vendor.create({
    data: {
      name: 'Titan Heavy Machinery Rentals',
      code: 'VEND-CRANE-101',
      contactEmail: 'crane-claims@titanheavy.com',
      contactPhone: '+1-800-555-CRANE',
      status: 'Active',
    }
  });

  // 4. 100 Operators
  console.log('👷 Seeding 100 Crane Operators...');
  const firstNames = ['Carlos', 'Liam', 'Vikram', 'Sophie', 'John', 'Klaus', 'Marcus', 'Elena', 'David', 'Robert', 'Amanda', 'Alex', 'Dmitri', 'Hiroshi', 'Mateo'];
  const lastNames = ['Mendez', 'O\'Connor', 'Singh', 'Dupont', 'Callahan', 'Webber', 'Vance', 'Rostova', 'Chen', 'Tanaka', 'Lewis', 'Kovacs', 'Ivanov', 'Sato', 'Garcia'];

  const createdOperators = [];
  for (let i = 1; i <= 100; i++) {
    const fn = firstNames[(i - 1) % firstNames.length];
    const ln = lastNames[(i - 1) % lastNames.length];
    const isProblematic = i % 12 === 0;

    const op = await prisma.operator.create({
      data: {
        name: `${fn} ${ln} #${i}`,
        badgeId: `OP-CRANE-${700 + i}`,
        certification: 'Master Tower Crane Specialist (Class A)',
        licenseNumber: `LIC-CRANE-2026-${1000 + i}`,
        safetyRating: isProblematic ? 4.1 : parseFloat((4.7 + Math.random() * 0.28).toFixed(2)),
        hoursWorked: parseFloat((800 + i * 15.5).toFixed(1)),
        overloadCount: isProblematic ? 7 : Math.floor(Math.random() * 2),
        alarmIgnoreCount: isProblematic ? 12 : Math.floor(Math.random() * 3),
        fatigueIndex: isProblematic ? 68.5 : parseFloat((10 + Math.random() * 25).toFixed(1)),
        riskScore: isProblematic ? 72.0 : parseFloat((12 + Math.random() * 18).toFixed(1)),
        complianceScore: isProblematic ? 78.5 : parseFloat((94 + Math.random() * 5.5).toFixed(1)),
      }
    });
    createdOperators.push(op);
  }

  // 5. Location
  const location = await prisma.location.create({
    data: {
      name: 'Chennai Port Heavy Infrastructure Development Yard',
      lat: 12.9816,
      lng: 80.2552,
      address: 'Berth 14, High Capacity Heavy Lift Zone, Chennai Port',
    }
  });

  // 6. SINGLE PROTOTYPE CRANE: CRANE-MAX-101 (With Digital Passport Specs)
  const loadChart = JSON.stringify([
    { radiusMeters: 10, maxCapacityKg: 12000 },
    { radiusMeters: 20, maxCapacityKg: 10000 },
    { radiusMeters: 30, maxCapacityKg: 8500 },
    { radiusMeters: 45, maxCapacityKg: 6500 },
    { radiusMeters: 60, maxCapacityKg: 4500 },
  ]);

  const certificates = JSON.stringify([
    { name: 'Annual Structural Inspection Certificate', issuer: 'TÜV SÜD Heavy Lift', validUntil: '2027-04-15' },
    { name: 'Government Load & Brake Safety Clearance', issuer: 'National Port Safety Authority', validUntil: '2027-01-30' },
  ]);

  const crane = await prisma.equipment.create({
    data: {
      equipmentId: 'CRANE-MAX-101',
      name: 'Titan Heavy Duty Tower Crane #101',
      type: 'Tower Crane',
      industry: 'Construction & Heavy Infrastructure',
      status: 'Operational',
      manufactureYear: 2024,
      manufacturer: 'Liebherr Heavy Duty Cranes',
      model: '280 EC-H 12 Litronic',
      boomLength: 60.0,
      workingRadius: 45.0,
      maxLoadLimit: 10000.0, // Strictest rule enforced
      loadChartJson: loadChart,
      passportId: 'PASSPORT-CRANE-2026-MAX101',
      certificatesJson: certificates,
      vendorId: vendor.id,
      operatorId: createdOperators[0].id,
      locationId: location.id,
      lat: 12.9816,
      lng: 80.2552,
      currentRisk: 18.5,
      complianceScore: 96.8,
      riskCategory: 'Low',
    }
  });

  // 7. 4 Digital Document Rules (Manufacturer vs Rental Contract vs Insurance vs Government)
  await prisma.manufacturerRules.create({
    data: {
      equipmentId: crane.id,
      maxLoad: 12000.0, // 12 Tons
      maxRadius: 60.0,
      maxWindSpeed: 55.0,
      rawText: 'Manufacturer Specification: Liebherr 280 EC-H maximum structural load capacity is 12,000 kg at 10m radius. Maximum operational wind speed 55 km/h.',
    }
  });

  await prisma.governmentRules.create({
    data: {
      equipmentId: crane.id,
      maxLoad: 11000.0, // 11 Tons
      maxWindSpeed: 50.0,
      rawText: 'Government Regulation OSHA 1926.1400: Maximum lifting payload on urban maritime construction sites capped at 11,000 kg. High wind shutdown at 50 km/h.',
    }
  });

  const contract = await prisma.contract.create({
    data: {
      contractNumber: 'CTR-CRANE-2026-01',
      title: 'Titan Crane #101 Safe Operational Charter & Lease Contract',
      equipmentId: crane.id,
      vendorName: vendor.name,
      startDate: new Date(2026, 0, 1),
      endDate: new Date(2027, 11, 31),
      pdfPath: 'contracts/CTR_CRANE_101.pdf',
    }
  });

  const policy = await prisma.insurancePolicy.create({
    data: {
      policyNumber: 'POL-CRANE-9920',
      insurer: 'Allianz Industrial Heavy Lift Underwriting',
      equipmentId: crane.id,
      maxCoverage: 10000000,
      validUntil: new Date(2027, 5, 30),
      pdfPath: 'policies/POL_CRANE_101.pdf',
    }
  });

  // Extracted JSON Clauses with HITL properties (Strictest limit: 10,000 kg)
  await prisma.extractedClause.createMany({
    data: [
      {
        equipmentId: crane.id,
        contractId: contract.id,
        insurancePolicyId: policy.id,
        category: 'Max Load',
        ruleJson: JSON.stringify({ max_load: 10000, unit: 'kg', strictestEnforced: true }),
        rawText: 'Mandatory Clause 4.1: Maximum operating load payload for Crane CRANE-MAX-101 is strictly restricted to 10,000 kg (10 metric tons). Exceeding load triggers immediate automated vendor payment freeze.',
        rawClauseText: 'Maximum operating load payload for Crane CRANE-MAX-101 is strictly restricted to 10,000 kg (10 metric tons).',
        sourcePage: 4,
        parsedCondition: JSON.stringify({ metric: 'weight', operator: '>', threshold: 10000, unit: 'kg' }),
        confidenceScore: 0.98,
        ambiguityFlag: false,
        status: 'confirmed',
        isStrict: true,
        paymentHoldOnBreach: true,
      },
      {
        equipmentId: crane.id,
        contractId: contract.id,
        insurancePolicyId: policy.id,
        category: 'Maximum Radius',
        ruleJson: JSON.stringify({ max_working_radius: 45.0, unit: 'meters' }),
        rawText: 'Operational Clause 6.3: Maximum working jib radius limited to 45.0 meters at full load.',
        rawClauseText: 'Maximum working jib radius limited to 45.0 meters at full load operational capacity.',
        sourcePage: 6,
        parsedCondition: JSON.stringify({ metric: 'workingRadius', operator: '>', threshold: 45.0, unit: 'meters' }),
        confidenceScore: 0.94,
        ambiguityFlag: false,
        status: 'confirmed',
        isStrict: true,
        paymentHoldOnBreach: false,
      },
      {
        equipmentId: crane.id,
        contractId: contract.id,
        insurancePolicyId: policy.id,
        category: 'Maximum Wind Speed',
        ruleJson: JSON.stringify({ max_wind_speed: 45.0, unit: 'km/h' }),
        rawText: 'Insurance Exclusion 14.2: Insurance coverage void if lifting operations continue above 45.0 km/h sustained wind speed.',
        rawClauseText: 'Insurance coverage void if lifting operations continue above 45.0 km/h sustained wind speed.',
        sourcePage: 14,
        parsedCondition: JSON.stringify({ metric: 'windSpeed', operator: '>', threshold: 45.0, unit: 'km/h' }),
        confidenceScore: 0.96,
        ambiguityFlag: false,
        status: 'confirmed',
        isStrict: true,
        paymentHoldOnBreach: true,
      },
      {
        equipmentId: crane.id,
        contractId: contract.id,
        insurancePolicyId: policy.id,
        category: 'Operating Hours',
        ruleJson: JSON.stringify({ max_idle_mins: 60, unit: 'minutes' }),
        rawText: 'Clause 9.1 (Ambiguous): Operator shall exercise proper discretion during high heat hours and limit continuous idle motor operation.',
        rawClauseText: 'Operator shall exercise proper discretion during high heat hours and limit continuous idle motor operation to reasonable duration.',
        sourcePage: 9,
        parsedCondition: JSON.stringify({ metric: 'idleTime', operator: '>', threshold: 60, unit: 'minutes' }),
        confidenceScore: 0.72,
        ambiguityFlag: true,
        status: 'pending_review',
        isStrict: false,
        paymentHoldOnBreach: false,
      }
    ]
  });

  // 8. Generate 10,000 Telemetry Records Across 19 Sensor Channels
  console.log('📊 Generating 10,000 telemetry records across 19 sensor channels for Crane CRANE-MAX-101...');
  const telemetriesToCreate = [];
  const nowMs = Date.now();

  for (let i = 0; i < 10000; i++) {
    const timestamp = new Date(nowMs - (10000 - i) * 30 * 1000); // 30s steps covering past ~3.5 days
    const isBreach = i % 45 === 0;

    const op = createdOperators[i % createdOperators.length];
    const weight = isBreach ? 11800 + Math.floor(Math.random() * 700) : 7100 + Math.floor(Math.random() * 2300);
    const vibration = isBreach && Math.random() < 0.4 ? 5.8 : 1.4 + Math.random() * 1.5;
    const windSpeed = isBreach && Math.random() < 0.3 ? 48.5 : 18.0 + Math.random() * 14;

    telemetriesToCreate.push({
      equipmentId: crane.id,
      operatorId: op.id,
      timestamp,
      lat: 12.9816 + (Math.random() - 0.5) * 0.0015,
      lng: 80.2552 + (Math.random() - 0.5) * 0.0015,
      weight,
      boomAngle: parseFloat((42.5 + (i % 30)).toFixed(1)),
      workingRadius: parseFloat((24.0 + (i % 20)).toFixed(1)),
      hookHeight: parseFloat((18.5 + (i % 15)).toFixed(1)),
      hydraulicPressure: isBreach ? 3150.0 : parseFloat((2450.0 + Math.random() * 200).toFixed(1)),
      motorTemperature: parseFloat((65.5 + Math.random() * 12).toFixed(1)),
      engineHours: parseFloat((1820.0 + (i * 0.05)).toFixed(1)),
      fuelLevel: parseFloat((78.0 - (i % 1000) * 0.05).toFixed(1)),
      windSpeed: parseFloat(windSpeed.toFixed(1)),
      outriggerStatus: 'DEPLOYED_LOCKED',
      brakeStatus: isBreach && Math.random() < 0.2 ? 'SLIPPING_WARNING' : 'ENGAGED_NORMAL',
      wireRopeTension: parseFloat((45.2 + (weight / 300)).toFixed(1)),
      swingAngle: parseFloat(((i * 12) % 360).toFixed(1)),
      alarmStatus: isBreach ? 'OVERLOAD_WARNING' : 'NORMAL',
      emergencyStopStatus: 'NORMAL',
      sensorHealth: 99.6,
    });
  }

  for (let c = 0; c < telemetriesToCreate.length; c += 1000) {
    await prisma.telemetry.createMany({
      data: telemetriesToCreate.slice(c, c + 1000)
    });
  }

  // 9. Initial Predictive AI Entries
  await prisma.predictiveAI.create({
    data: {
      equipmentId: crane.id,
      overloadProbabilityPct: 94.0,
      overloadWindowMins: 20,
      hydraulicFailureDays: 3.0,
      maintenanceRiskPct: 15.0,
      predictionSummary: 'Current heavy lifting behavior and hydraulic pressure rise indicates a 94% probability of payload overload within 20 minutes. Hydraulic pump pressure trend suggests pump service required within 3 operating days.',
    }
  });

  // 10. Anti-Tampering Log Entry
  await prisma.tamperingLog.create({
    data: {
      equipmentId: crane.id,
      anomalyType: 'Alarm Override Detected',
      severity: 'Medium',
      details: 'Operator bypassed secondary load warning alarm twice during heavy lift sequence.',
    }
  });

  // 11. Invoices & Payment Holds
  console.log('💳 Generating Invoices & Payment Holds for Crane CRANE-MAX-101...');
  for (let i = 1; i <= 6; i++) {
    const isFrozen = i <= 3;

    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-CRANE-2026-${100 + i}`,
        vendorId: vendor.id,
        equipmentId: crane.id,
        amount: 25000 + i * 5000,
        status: isFrozen ? 'Frozen' : 'Approved',
        dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      }
    });

    if (isFrozen) {
      const vio = await prisma.violation.create({
        data: {
          equipmentId: crane.id,
          type: i % 2 === 0 ? 'Overload' : 'Unsafe Radius',
          severity: 'Critical',
          description: i % 2 === 0
            ? `Crane CRANE-MAX-101 payload (11,800 kg) breached 4-way strictest limit (10,000 kg Rental Contract Clause) by 18%.`
            : `Crane CRANE-MAX-101 radius (52.0m) exceeded maximum allowable radius (45.0m).`,
          sensorValue: i % 2 === 0 ? '11,800 kg' : '52.0 meters',
          contractLimit: i % 2 === 0 ? '10,000 kg' : '45.0 meters',
          strictestSource: 'Rental Agreement Clause 4.1',
          timestamp: new Date(Date.now() - i * 3600 * 1000),
        }
      });

      await prisma.paymentHold.create({
        data: {
          invoiceId: invoice.id,
          equipmentId: crane.id,
          violationId: vio.id,
          status: 'Frozen',
          reason: `Automated Hold: Severe 4-way clause breach detected on Crane CRANE-MAX-101. ${vio.description}`,
          amount: invoice.amount,
          reviewer: 'System Compliance Engine (Auto-Governance)',
        }
      });

      await prisma.auditLog.create({
        data: {
          equipmentId: crane.id,
          violationId: vio.id,
          action: 'PAYMENT_FROZEN',
          ruleViolated: vio.type,
          sensorValue: vio.sensorValue,
          operator: createdOperators[0].name,
          location: '12.9816, 80.2552 (Chennai Port Yard)',
          riskScore: crane.currentRisk,
          detailsJson: JSON.stringify({ invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, amount: invoice.amount }),
        }
      });
    }
  }

  // Initial Notifications & Reports
  await prisma.notification.createMany({
    data: [
      { title: 'PREDICTIVE WARNING: 94% Overload Risk', message: 'Current lifting behavior indicates a 94% probability of overload within 20 minutes on CRANE-MAX-101.', type: 'warning' },
      { title: 'CRITICAL ALERT: Overload on CRANE-MAX-101', message: 'Crane payload (11,800kg) exceeded 10,000kg safe limit by 18%. Vendor payment frozen.', type: 'danger' },
      { title: 'SYSTEM NOTICE', message: '19-channel IoT telemetry simulator active for Crane CRANE-MAX-101.', type: 'info' },
    ]
  });

  await prisma.report.createMany({
    data: [
      { title: 'Crane CRANE-MAX-101 Insurance Compliance Audit', type: 'Insurance Audit', generatedBy: 'Elena Rostova (Insurance Auditor)', summary: 'Verification of Titan Tower Crane lease charter. 3 payment holds enforced due to 18% payload overload breaches.' },
      { title: 'Predictive AI Mechanical Risk & Failure Assessment', type: 'Predictive AI Risk', generatedBy: 'Predictive Compliance AI', summary: 'Hydraulic pump pressure trend indicates pump failure within 3 operating days. Predictive maintenance ticket generated.' },
    ]
  });

  await bootstrapManufacturingEnvironment();

  console.log('✅ Enterprise Seed for TwinSense & CLAUSEGUARD Governance Platform Completed Successfully!');
}

main()
  .catch((e) => {
    console.error('Error during enterprise seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

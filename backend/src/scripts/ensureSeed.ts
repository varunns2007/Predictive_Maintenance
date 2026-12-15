import prisma from '../db/client';
import { bootstrapManufacturingEnvironment } from '../services/manufacturingBootstrap';

async function ensureSeed() {
  const equipmentCount = await prisma.equipment.count();

  if (equipmentCount > 0) {
    console.log(`✅ Existing database detected (${equipmentCount} assets). Preserving operational records and syncing manufacturing registry...`);
    await bootstrapManufacturingEnvironment();
    return;
  }

  console.log('🌱 Fresh SQLite database detected. Seeding initial CLAUSEGUARD + TwinSense data...');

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
    const roleObj = await prisma.role.upsert({
      where: { name: r.name },
      update: {},
      create: r,
    });
    createdRoles[r.name] = roleObj.id;
  }

  await prisma.user.upsert({
    where: { email: 'varun@enterprise.com' },
    update: {},
    create: {
      name: 'Varun',
      email: 'varun@enterprise.com',
      password: 'password123',
      roleId: createdRoles['System Administrator'],
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    },
  });

  const vendor = await prisma.vendor.upsert({
    where: { code: 'VEND-CRANE-101' },
    update: {},
    create: {
      name: 'Titan Heavy Machinery Rentals',
      code: 'VEND-CRANE-101',
      contactEmail: 'crane-claims@titanheavy.com',
      contactPhone: '+1-800-555-CRANE',
      status: 'Active',
    },
  });

  const firstNames = ['Carlos', 'Liam', 'Vikram', 'Sophie', 'John', 'Klaus', 'Marcus', 'Elena', 'David', 'Robert', 'Amanda', 'Alex', 'Dmitri', 'Hiroshi', 'Mateo'];
  const lastNames = ['Mendez', "O'Connor", 'Singh', 'Dupont', 'Callahan', 'Webber', 'Vance', 'Rostova', 'Chen', 'Tanaka', 'Lewis', 'Kovacs', 'Ivanov', 'Sato', 'Garcia'];

  const opCount = process.env.COMPACT_SEED === 'true' ? 25 : 100;
  const createdOperators = [];
  for (let i = 1; i <= opCount; i++) {
    const fn = firstNames[(i - 1) % firstNames.length];
    const ln = lastNames[(i - 1) % lastNames.length];
    const isProblematic = i % 12 === 0;
    const op = await prisma.operator.create({
      data: {
        name: `${fn} ${ln} #${i}`,
        badgeId: `OP-CRANE-${700 + i}`,
        certification: 'Master Tower Crane Specialist (Class A)',
        licenseNumber: `LIC-CRANE-2026-${1000 + i}`,
        safetyRating: isProblematic ? 4.1 : 4.85,
        hoursWorked: parseFloat((800 + i * 15.5).toFixed(1)),
        overloadCount: isProblematic ? 7 : i % 2,
        alarmIgnoreCount: isProblematic ? 12 : i % 3,
        fatigueIndex: isProblematic ? 68.5 : 18.0,
        riskScore: isProblematic ? 72.0 : 16.0,
        complianceScore: isProblematic ? 78.5 : 96.5,
      },
    });
    createdOperators.push(op);
  }

  const location = await prisma.location.create({
    data: {
      name: 'Chennai Port Heavy Infrastructure Development Yard',
      lat: 12.9816,
      lng: 80.2552,
      address: 'Berth 14, High Capacity Heavy Lift Zone, Chennai Port',
    },
  });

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
      environment: 'heavy-equipment',
      status: 'Operational',
      manufactureYear: 2024,
      manufacturer: 'Liebherr Heavy Duty Cranes',
      model: '280 EC-H 12 Litronic',
      boomLength: 60.0,
      workingRadius: 45.0,
      maxLoadLimit: 10000.0,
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
    },
  });

  await prisma.manufacturerRules.create({
    data: {
      equipmentId: crane.id,
      maxLoad: 12000.0,
      maxRadius: 60.0,
      maxWindSpeed: 55.0,
      rawText: 'Manufacturer Specification: Liebherr 280 EC-H maximum structural load capacity is 12,000 kg at 10m radius. Maximum operational wind speed 55 km/h.',
    },
  });

  await prisma.governmentRules.create({
    data: {
      equipmentId: crane.id,
      maxLoad: 11000.0,
      maxWindSpeed: 50.0,
      rawText: 'Government Regulation OSHA 1926.1400: Maximum lifting payload on urban maritime construction sites capped at 11,000 kg. High wind shutdown at 50 km/h.',
    },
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
    },
  });

  const policy = await prisma.insurancePolicy.create({
    data: {
      policyNumber: 'POL-CRANE-9920',
      insurer: 'Allianz Industrial Heavy Lift Underwriting',
      equipmentId: crane.id,
      maxCoverage: 10000000,
      validUntil: new Date(2027, 5, 30),
      pdfPath: 'policies/POL_CRANE_101.pdf',
    },
  });

  await prisma.extractedClause.createMany({
    data: [
      {
        equipmentId: crane.id,
        contractId: contract.id,
        insurancePolicyId: policy.id,
        category: 'Max Load',
        ruleJson: JSON.stringify({ max_load: 10000, unit: 'kg', strictestEnforced: true }),
        rawText: 'Mandatory Clause 4.1: Maximum operating load payload for Crane CRANE-MAX-101 is strictly restricted to 10,000 kg.',
        rawClauseText: 'Maximum operating load payload strictly restricted to 10,000 kg.',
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
        category: 'Maximum Wind Speed',
        ruleJson: JSON.stringify({ max_wind_speed: 45.0, unit: 'km/h' }),
        rawText: 'Insurance Exclusion 14.2: Insurance coverage void above 45.0 km/h sustained wind speed.',
        rawClauseText: 'Insurance coverage void above 45.0 km/h sustained wind speed.',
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
        rawText: 'Clause 9.1 (Ambiguous): Operator shall exercise proper discretion during high heat hours.',
        rawClauseText: 'Operator shall exercise proper discretion during high heat hours.',
        sourcePage: 9,
        parsedCondition: JSON.stringify({ metric: 'idleTime', operator: '>', threshold: 60, unit: 'minutes' }),
        confidenceScore: 0.72,
        ambiguityFlag: true,
        status: 'pending_review',
        isStrict: false,
        paymentHoldOnBreach: false,
      },
    ],
  });

  // Seed initial sample invoices & payment holds for CLAUSEGUARD workflows
  for (let i = 1; i <= 3; i++) {
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-CRANE-2026-${100 + i}`,
        vendorId: vendor.id,
        equipmentId: crane.id,
        amount: 25000 + i * 5000,
        status: i <= 2 ? 'Frozen' : 'Approved',
        dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      },
    });
    if (i <= 2) {
      const vio = await prisma.violation.create({
        data: {
          equipmentId: crane.id,
          type: 'Overload',
          severity: 'Critical',
          description: `Crane CRANE-MAX-101 payload (11,800 kg) breached strictest limit (10,000 kg) by 18%.`,
          sensorValue: '11,800 kg',
          contractLimit: '10,000 kg',
          strictestSource: 'Rental Agreement Clause 4.1',
        },
      });
      await prisma.paymentHold.create({
        data: {
          invoiceId: invoice.id,
          equipmentId: crane.id,
          violationId: vio.id,
          status: 'Frozen',
          reason: `Automated Hold: ${vio.description}`,
          amount: invoice.amount,
          reviewer: 'System Compliance Engine',
        },
      });
    }
  }

  await prisma.notification.create({
    data: {
      title: 'TwinSense Initialized',
      message: 'Smart Factory Line A (CNC-001 -> ASM-001 -> PKG-001) and Crane CRANE-MAX-101 online.',
      type: 'info',
    },
  });

  await bootstrapManufacturingEnvironment();
  console.log('✅ Initial TwinSense + CLAUSEGUARD seed completed.');
}

ensureSeed()
  .catch((err) => {
    console.error('Seed check failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

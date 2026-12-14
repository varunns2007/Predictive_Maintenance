import prisma from '../db/client';

interface MachineSeedSpec {
  equipmentId: string;
  name: string;
  type: string;
  manufacturer: string;
  model: string;
  passportId: string;
  stationOrder: number;
  nominalCapacityPerHour: number;
  nominalCycleTimeSec: number;
  bufferCapacity: number;
  maintenanceCostUsd: number;
  maintenanceDurationMins: number;
  compatibleModelTypes: string[];
  operatingConstraints: Record<string, any>;
  maintenanceSpec: Record<string, any>;
  latOffset: number;
  lngOffset: number;
}

const FACTORY_MACHINES: MachineSeedSpec[] = [
  {
    equipmentId: 'CNC-001',
    name: 'Precision 5-Axis CNC Machining Station #001',
    type: 'CNC Machining Center',
    manufacturer: 'DMG MORI Industrial',
    model: 'DMU 50 3rd Generation',
    passportId: 'PASSPORT-CNC-2026-001',
    stationOrder: 1,
    nominalCapacityPerHour: 120,
    nominalCycleTimeSec: 30,
    bufferCapacity: 20,
    maintenanceCostUsd: 1400,
    maintenanceDurationMins: 25,
    compatibleModelTypes: ['isolation_forest', 'random_forest_ai4i'],
    operatingConstraints: {
      maxTemperatureC: 82.0,
      minTemperatureC: 18.0,
      maxVibrationMmS: 5.5,
      minRpm: 800,
      maxRpm: 2400,
      maxTorqueNm: 65.0,
      maxToolWearMin: 210.0,
      maxMotorCurrentA: 24.0,
      canReduceSpeedPct: [70, 85],
    },
    maintenanceSpec: {
      preventiveIntervalHours: 500,
      toolReplacementWearMin: 180,
      maintenanceDurationMins: 25,
      estimatedCostUsd: 1400,
    },
    latOffset: 0.0012,
    lngOffset: 0.0012,
  },
  {
    equipmentId: 'ASM-001',
    name: '6-Axis Robotic Assembly Station #001',
    type: 'Robotic Assembly Cell',
    manufacturer: 'FANUC Robotics Industrial',
    model: 'R-2000iC/210F Cell',
    passportId: 'PASSPORT-ASM-2026-001',
    stationOrder: 2,
    nominalCapacityPerHour: 100,
    nominalCycleTimeSec: 36,
    bufferCapacity: 15,
    maintenanceCostUsd: 1850,
    maintenanceDurationMins: 35,
    compatibleModelTypes: ['isolation_forest', 'random_forest_ai4i', 'bearing_vibration_rf'],
    operatingConstraints: {
      maxTemperatureC: 80.0,
      minTemperatureC: 18.0,
      maxVibrationMmS: 5.0,
      minRpm: 900,
      maxRpm: 2100,
      maxTorqueNm: 62.0,
      maxToolWearMin: 200.0,
      maxMotorCurrentA: 22.0,
      canReduceSpeedPct: [75, 85],
    },
    maintenanceSpec: {
      preventiveIntervalHours: 400,
      bearingInspectionVibrationMmS: 4.0,
      maintenanceDurationMins: 35,
      estimatedCostUsd: 1850,
    },
    latOffset: 0.0014,
    lngOffset: 0.0016,
  },
  {
    equipmentId: 'PKG-001',
    name: 'High-Speed Automated Packaging Station #001',
    type: 'Automated Packaging Unit',
    manufacturer: 'Bosch Packaging Technology',
    model: 'Pack 403 Flow Wrapper',
    passportId: 'PASSPORT-PKG-2026-001',
    stationOrder: 3,
    nominalCapacityPerHour: 110,
    nominalCycleTimeSec: 32.73,
    bufferCapacity: 20,
    maintenanceCostUsd: 1100,
    maintenanceDurationMins: 20,
    compatibleModelTypes: ['isolation_forest', 'random_forest_ai4i'],
    operatingConstraints: {
      maxTemperatureC: 78.0,
      minTemperatureC: 15.0,
      maxVibrationMmS: 4.8,
      minRpm: 950,
      maxRpm: 2200,
      maxTorqueNm: 55.0,
      maxToolWearMin: 220.0,
      maxMotorCurrentA: 20.0,
      canReduceSpeedPct: [80, 90],
    },
    maintenanceSpec: {
      preventiveIntervalHours: 600,
      maintenanceDurationMins: 20,
      estimatedCostUsd: 1100,
    },
    latOffset: 0.0016,
    lngOffset: 0.0020,
  },
];

const STANDARD_MANUFACTURING_SENSORS = [
  { metricKey: 'temperature', label: 'Spindle / Drive Temperature', unit: '°C', minNormal: 28, maxNormal: 65, warningHigh: 72, criticalHigh: 80 },
  { metricKey: 'vibration', label: 'Bearing RMS Vibration', unit: 'mm/s', minNormal: 0.5, maxNormal: 2.8, warningHigh: 3.8, criticalHigh: 5.0 },
  { metricKey: 'rpm', label: 'Rotational Speed', unit: 'RPM', minNormal: 1350, maxNormal: 1750, warningLow: 1150, criticalLow: 900, warningHigh: 1950, criticalHigh: 2150 },
  { metricKey: 'torque', label: 'Drive Torque', unit: 'Nm', minNormal: 28, maxNormal: 48, warningHigh: 55, criticalHigh: 62 },
  { metricKey: 'toolWear', label: 'Cumulative Tool / Bearing Wear', unit: 'min', minNormal: 0, maxNormal: 140, warningHigh: 170, criticalHigh: 200 },
  { metricKey: 'motorCurrent', label: 'Motor Phase Current', unit: 'A', minNormal: 8, maxNormal: 16, warningHigh: 19, criticalHigh: 22 },
  { metricKey: 'cycleTimeSec', label: 'Actual Cycle Time', unit: 's', minNormal: 28, maxNormal: 38, warningHigh: 45, criticalHigh: 55 },
  { metricKey: 'productionCount', label: 'Cumulative Units Produced', unit: 'units', minNormal: 0, maxNormal: 100000 },
  { metricKey: 'queueSize', label: 'Input Buffer Queue Length', unit: 'units', minNormal: 0, maxNormal: 12, warningHigh: 15, criticalHigh: 19 },
  { metricKey: 'energyKwh', label: 'Instantaneous Energy Draw', unit: 'kWh', minNormal: 4, maxNormal: 18, warningHigh: 22, criticalHigh: 26 },
];

export async function bootstrapManufacturingEnvironment() {
  // 1. Ensure Factory exists and is default
  const factory = await prisma.factory.upsert({
    where: { code: 'FAC-TWINSENSE-01' },
    update: {
      name: 'TwinSense Smart Manufacturing Plant #1',
      industry: 'Precision Industrial Manufacturing',
      location: 'Chennai Industrial Corridor, Bay 4',
      isDefault: true,
    },
    create: {
      code: 'FAC-TWINSENSE-01',
      name: 'TwinSense Smart Manufacturing Plant #1',
      industry: 'Precision Industrial Manufacturing',
      location: 'Chennai Industrial Corridor, Bay 4',
      description: 'Default 3-station serial manufacturing environment for predictive maintenance, bottleneck analysis, and digital twin simulation.',
      isDefault: true,
    },
  });

  // 2. Ensure Production Line exists
  const line = await prisma.productionLine.upsert({
    where: { code: 'LINE-A-01' },
    update: {
      factoryId: factory.id,
      name: 'Line A — Precision Drive Assembly',
      targetThroughputPerHour: 100.0,
    },
    create: {
      factoryId: factory.id,
      code: 'LINE-A-01',
      name: 'Line A — Precision Drive Assembly',
      targetThroughputPerHour: 100.0,
      status: 'Operational',
    },
  });

  const vendor = await prisma.vendor.upsert({
    where: { code: 'VEND-MFG-101' },
    update: {},
    create: {
      name: 'Apex Precision Automation Systems',
      code: 'VEND-MFG-101',
      contactEmail: 'service@apexautomation.example',
      contactPhone: '+91-44-5550-2200',
      status: 'Active',
    },
  });

  const location = await prisma.location.findFirst() || await prisma.location.create({
    data: {
      name: 'TwinSense Smart Factory Bay 4',
      address: 'Chennai Industrial Corridor',
      lat: 12.9828,
      lng: 80.2564,
    },
  });

  const operator = await prisma.operator.findFirst();

  // 3. Upsert CRANE-MAX-101 environment & model compatibility cleanly without overwriting its telemetry/risk
  const crane = await prisma.equipment.findUnique({ where: { equipmentId: 'CRANE-MAX-101' } });
  if (crane) {
    await prisma.equipment.update({
      where: { id: crane.id },
      data: {
        environment: 'heavy-equipment',
        compatibleModelTypes: JSON.stringify([]), // Explicitly no manufacturing ML model trained for tower cranes
        alternativeResourceIds: JSON.stringify([]),
        operatingConstraintsJson: JSON.stringify({
          maxLoadKg: 10000,
          maxRadiusMeters: 45,
          maxWindSpeedKmH: 45,
          loadRadiusEnvelopeRequired: true,
        }),
      },
    });

    await prisma.digitalTwinState.upsert({
      where: { equipmentId: crane.id },
      update: {
        environment: 'heavy-equipment',
        complianceScore: crane.complianceScore,
        governanceRiskScore: crane.currentRisk,
      },
      create: {
        equipmentId: crane.id,
        environment: 'heavy-equipment',
        operatingStatus: crane.status.toUpperCase(),
        healthScore: crane.healthScore,
        complianceScore: crane.complianceScore,
        governanceRiskScore: crane.currentRisk,
        effectiveCapacityPerHour: 0,
        nominalCapacityPerHour: 0,
        currentCycleTimeSec: 0,
        dataSource: 'VIRTUAL_SIM',
        complianceConstraintsJson: JSON.stringify({
          maxLoadKg: crane.maxLoadLimit,
          maxRadiusMeters: crane.workingRadius,
          maxWindSpeedKmH: 45.0,
        }),
      },
    });
  }

  // 4. Upsert CNC-001, ASM-001, PKG-001
  const createdMachines: Record<string, any> = {};

  for (const spec of FACTORY_MACHINES) {
    const existing = await prisma.equipment.findUnique({ where: { equipmentId: spec.equipmentId } });
    const machine = existing
      ? await prisma.equipment.update({
          where: { id: existing.id },
          data: {
            environment: 'manufacturing',
            productionLineId: line.id,
            stationOrder: spec.stationOrder,
            nominalCapacityPerHour: spec.nominalCapacityPerHour,
            nominalCycleTimeSec: spec.nominalCycleTimeSec,
            bufferCapacity: spec.bufferCapacity,
            maintenanceCostUsd: spec.maintenanceCostUsd,
            maintenanceDurationMins: spec.maintenanceDurationMins,
            compatibleModelTypes: JSON.stringify(spec.compatibleModelTypes),
            operatingConstraintsJson: JSON.stringify(spec.operatingConstraints),
            maintenanceSpecJson: JSON.stringify(spec.maintenanceSpec),
            alternativeResourceIds: JSON.stringify([]),
          },
        })
      : await prisma.equipment.create({
          data: {
            equipmentId: spec.equipmentId,
            name: spec.name,
            type: spec.type,
            industry: 'Smart Manufacturing & Industrial Automation',
            environment: 'manufacturing',
            status: 'Operational',
            manufactureYear: 2025,
            manufacturer: spec.manufacturer,
            model: spec.model,
            boomLength: 0,
            workingRadius: 0,
            maxLoadLimit: spec.operatingConstraints.maxTorqueNm,
            passportId: spec.passportId,
            certificatesJson: JSON.stringify([
              { name: 'ISO 10816 Vibration & Bearing Certification', issuer: 'TÜV Industrial', validUntil: '2027-08-30' },
              { name: 'OSHA Machinery Safeguarding Clearance', issuer: 'Industrial Safety Board', validUntil: '2027-06-15' },
            ]),
            vendorId: vendor.id,
            operatorId: operator?.id,
            locationId: location.id,
            productionLineId: line.id,
            stationOrder: spec.stationOrder,
            nominalCapacityPerHour: spec.nominalCapacityPerHour,
            nominalCycleTimeSec: spec.nominalCycleTimeSec,
            bufferCapacity: spec.bufferCapacity,
            currentQueueSize: spec.stationOrder === 1 ? 4 : spec.stationOrder === 2 ? 6 : 3,
            healthScore: 96.5,
            maintenanceCostUsd: spec.maintenanceCostUsd,
            maintenanceDurationMins: spec.maintenanceDurationMins,
            compatibleModelTypes: JSON.stringify(spec.compatibleModelTypes),
            operatingConstraintsJson: JSON.stringify(spec.operatingConstraints),
            maintenanceSpecJson: JSON.stringify(spec.maintenanceSpec),
            alternativeResourceIds: JSON.stringify([]),
            lat: 12.9816 + spec.latOffset,
            lng: 80.2552 + spec.lngOffset,
            currentRisk: 14.0,
            complianceScore: 98.5,
            riskCategory: 'Low',
          },
        });

    createdMachines[spec.equipmentId] = machine;

    // Sensor definitions
    for (const s of STANDARD_MANUFACTURING_SENSORS) {
      await prisma.sensorDefinition.upsert({
        where: { equipmentId_metricKey: { equipmentId: machine.id, metricKey: s.metricKey } },
        update: {
          label: s.label,
          unit: s.unit,
          minNormal: s.minNormal,
          maxNormal: s.maxNormal,
          warningHigh: s.warningHigh,
          criticalHigh: s.criticalHigh,
          warningLow: s.warningLow,
          criticalLow: s.criticalLow,
        },
        create: {
          equipmentId: machine.id,
          metricKey: s.metricKey,
          label: s.label,
          unit: s.unit,
          minNormal: s.minNormal,
          maxNormal: s.maxNormal,
          warningHigh: s.warningHigh,
          criticalHigh: s.criticalHigh,
          warningLow: s.warningLow,
          criticalLow: s.criticalLow,
          sourceType: 'VIRTUAL_SIM',
        },
      });
    }

    // Manufacturing compliance rules & confirmed clauses if none exist yet
    const existingClauses = await prisma.extractedClause.count({ where: { equipmentId: machine.id } });
    if (existingClauses === 0) {
      await prisma.manufacturerRules.create({
        data: {
          equipmentId: machine.id,
          maxLoad: spec.operatingConstraints.maxTorqueNm,
          maxRadius: spec.operatingConstraints.maxRpm,
          maxWindSpeed: spec.operatingConstraints.maxTemperatureC,
          rawText: `OEM Manual (${spec.manufacturer} ${spec.model}): Max thermal threshold ${spec.operatingConstraints.maxTemperatureC}°C, Max RMS vibration ${spec.operatingConstraints.maxVibrationMmS} mm/s.`,
        },
      });

      await prisma.governmentRules.create({
        data: {
          equipmentId: machine.id,
          maxLoad: spec.operatingConstraints.maxMotorCurrentA,
          maxWindSpeed: spec.operatingConstraints.maxTemperatureC + 5,
          rawText: `ISO 10816 / Factory Safety Standard: Mandatory maintenance or shutdown if vibration exceeds ${spec.operatingConstraints.maxVibrationMmS} mm/s or motor housing exceeds ${spec.operatingConstraints.maxTemperatureC}°C.`,
        },
      });

      const mfgContract = await prisma.contract.create({
        data: {
          contractNumber: `CTR-${spec.equipmentId}-2026`,
          title: `${spec.name} SLA & Maintenance Warranty Agreement`,
          equipmentId: machine.id,
          vendorName: vendor.name,
          startDate: new Date(2026, 0, 1),
          endDate: new Date(2027, 11, 31),
          pdfPath: `contracts/${spec.equipmentId}_SLA.pdf`,
        },
      });

      await prisma.extractedClause.createMany({
        data: [
          {
            equipmentId: machine.id,
            contractId: mfgContract.id,
            category: 'Max Temperature',
            ruleJson: JSON.stringify({ max_temperature: spec.operatingConstraints.maxTemperatureC, unit: '°C' }),
            rawText: `SLA Clause 3.1: Operating bearing/spindle temperature must remain at or below ${spec.operatingConstraints.maxTemperatureC}°C. Delaying maintenance past critical thermal threshold invalidates warranty coverage.`,
            rawClauseText: `Operating temperature must remain <= ${spec.operatingConstraints.maxTemperatureC}°C.`,
            sourcePage: 3,
            parsedCondition: JSON.stringify({ metric: 'temperature', operator: '>', threshold: spec.operatingConstraints.maxTemperatureC, unit: '°C' }),
            confidenceScore: 0.97,
            ambiguityFlag: false,
            status: 'confirmed',
            isStrict: true,
            paymentHoldOnBreach: false,
          },
          {
            equipmentId: machine.id,
            contractId: mfgContract.id,
            category: 'Max Vibration',
            ruleJson: JSON.stringify({ max_vibration: spec.operatingConstraints.maxVibrationMmS, unit: 'mm/s' }),
            rawText: `Safety Clause 4.2: Bearing vibration must not exceed ${spec.operatingConstraints.maxVibrationMmS} mm/s RMS during continuous production.`,
            rawClauseText: `Bearing vibration must not exceed ${spec.operatingConstraints.maxVibrationMmS} mm/s RMS.`,
            sourcePage: 4,
            parsedCondition: JSON.stringify({ metric: 'vibration', operator: '>', threshold: spec.operatingConstraints.maxVibrationMmS, unit: 'mm/s' }),
            confidenceScore: 0.95,
            ambiguityFlag: false,
            status: 'confirmed',
            isStrict: true,
            paymentHoldOnBreach: false,
          },
          {
            equipmentId: machine.id,
            contractId: mfgContract.id,
            category: 'Operating RPM Envelope',
            ruleJson: JSON.stringify({ min_rpm: spec.operatingConstraints.minRpm, max_rpm: spec.operatingConstraints.maxRpm, unit: 'RPM' }),
            rawText: `Process Clause 5.1: Machine rotational speed must operate within [${spec.operatingConstraints.minRpm}, ${spec.operatingConstraints.maxRpm}] RPM envelope.`,
            rawClauseText: `Speed must remain between ${spec.operatingConstraints.minRpm} and ${spec.operatingConstraints.maxRpm} RPM.`,
            sourcePage: 5,
            parsedCondition: JSON.stringify({ metric: 'rpm', operator: 'range', min: spec.operatingConstraints.minRpm, max: spec.operatingConstraints.maxRpm, unit: 'RPM' }),
            confidenceScore: 0.93,
            ambiguityFlag: false,
            status: 'confirmed',
            isStrict: true,
            paymentHoldOnBreach: false,
          },
        ],
      });
    }

    // Initial Digital Twin State
    await prisma.digitalTwinState.upsert({
      where: { equipmentId: machine.id },
      update: {
        environment: 'manufacturing',
        nominalCapacityPerHour: spec.nominalCapacityPerHour,
      },
      create: {
        equipmentId: machine.id,
        environment: 'manufacturing',
        operatingStatus: 'NORMAL',
        healthScore: 96.5,
        predictedFailureProb: 0.04,
        complianceScore: 98.5,
        governanceRiskScore: 14.0,
        effectiveCapacityPerHour: spec.nominalCapacityPerHour,
        nominalCapacityPerHour: spec.nominalCapacityPerHour,
        currentCycleTimeSec: spec.nominalCycleTimeSec,
        queueSize: machine.currentQueueSize,
        wipCount: machine.currentQueueSize,
        isBottleneck: spec.equipmentId === 'ASM-001',
        bottleneckReason: spec.equipmentId === 'ASM-001' ? 'Nominal structural constraint (100 u/hr lowest capacity on Line A)' : null,
        dataSource: 'VIRTUAL_SIM',
        simulationClock: new Date().toISOString(),
        complianceConstraintsJson: JSON.stringify(spec.operatingConstraints),
        dependenciesJson: JSON.stringify({
          upstream: spec.stationOrder === 1 ? [] : [spec.stationOrder === 2 ? 'CNC-001' : 'ASM-001'],
          downstream: spec.stationOrder === 3 ? [] : [spec.stationOrder === 1 ? 'ASM-001' : 'PKG-001'],
        }),
      },
    });
  }

  // 5. Serial Dependencies: CNC-001 -> ASM-001 -> PKG-001
  const cnc = createdMachines['CNC-001'];
  const asm = createdMachines['ASM-001'];
  const pkg = createdMachines['PKG-001'];

  await prisma.machineDependency.upsert({
    where: {
      productionLineId_upstreamEquipmentId_downstreamEquipmentId: {
        productionLineId: line.id,
        upstreamEquipmentId: cnc.id,
        downstreamEquipmentId: asm.id,
      },
    },
    update: { bufferCapacity: 20, dependencyType: 'SERIAL', isCriticalPath: true },
    create: {
      productionLineId: line.id,
      upstreamEquipmentId: cnc.id,
      downstreamEquipmentId: asm.id,
      dependencyType: 'SERIAL',
      bufferCapacity: 20,
      currentWip: 6,
      isCriticalPath: true,
    },
  });

  await prisma.machineDependency.upsert({
    where: {
      productionLineId_upstreamEquipmentId_downstreamEquipmentId: {
        productionLineId: line.id,
        upstreamEquipmentId: asm.id,
        downstreamEquipmentId: pkg.id,
      },
    },
    update: { bufferCapacity: 15, dependencyType: 'SERIAL', isCriticalPath: true },
    create: {
      productionLineId: line.id,
      upstreamEquipmentId: asm.id,
      downstreamEquipmentId: pkg.id,
      dependencyType: 'SERIAL',
      bufferCapacity: 15,
      currentWip: 3,
      isCriticalPath: true,
    },
  });

  return { factory, line, machines: [cnc, asm, pkg] };
}

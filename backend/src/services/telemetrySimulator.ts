import prisma from '../db/client';
import { ENV } from '../config/env';
import { ingestTelemetry } from './telemetryIngestionService';
import { evaluateCompliance, TelemetryPayload } from './complianceEngine';

export type ManufacturingFaultMode =
  | 'NORMAL'
  | 'OVERHEATING'
  | 'BEARING_DEGRADATION'
  | 'TOOL_WEAR'
  | 'MOTOR_OVERLOAD'
  | 'SPEED_DEGRADATION'
  | 'PRODUCTION_BLOCKAGE'
  | 'SENSOR_FAILURE'
  | 'MACHINE_BREAKDOWN'
  | 'MAINTENANCE_RECOVERY';

interface HiddenMachineSimState {
  equipmentId: string; // e.g., CNC-001
  nominalCycleSec: number;
  baseTemp: number;
  baseVib: number;
  baseRpm: number;
  baseTorque: number;
  baseCurrent: number;
  // Hidden ground truth (never sent to ML inference inputs)
  hiddenFaultMode: ManufacturingFaultMode;
  hiddenDegradationLevel: number; // 0.0 -> 1.0
  degradationRatePerTick: number;
  toolWearMin: number;
  operatingHours: number;
  productionCount: number;
  queueSize: number;
  bufferCapacity: number;
  lastEnergyKwh: number;
  maintenanceRemainingTicks: number;
  frozenSensorReading: number | null;
}

export interface SimulatorStatusSnapshot {
  running: boolean;
  seed: number;
  speedMultiplier: number;
  tick: number;
  simulationClockIso: string;
  machines: Array<{
    equipmentId: string;
    operatingHours: number;
    productionCount: number;
    queueSize: number;
    toolWearMin: number;
    maintenanceRemainingTicks: number;
    hiddenFaultMode?: ManufacturingFaultMode;
    hiddenDegradationLevel?: number;
  }>;
}

// Deterministic mulberry32 PRNG
function createSeededRng(seed: number) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let simulatorInterval: NodeJS.Timeout | null = null;
let isRunning = false;
let currentSeed = 20260401;
let speedMultiplier = 1;
let simTick = 0;
let simClockMs = Date.parse('2026-12-14T08:00:00.000Z');
let rng = createSeededRng(currentSeed);

type TwinBroadcastHook = (payload: any) => void;
let broadcastHook: TwinBroadcastHook | null = null;

export function registerTwinBroadcastHook(hook: TwinBroadcastHook) {
  broadcastHook = hook;
}

const DEFAULT_MACHINE_STATES: Record<string, HiddenMachineSimState> = {
  'CNC-001': {
    equipmentId: 'CNC-001',
    nominalCycleSec: 30.0,
    baseTemp: 44.0,
    baseVib: 1.4,
    baseRpm: 1680,
    baseTorque: 38.0,
    baseCurrent: 12.2,
    hiddenFaultMode: 'NORMAL',
    hiddenDegradationLevel: 0.04,
    degradationRatePerTick: 0.0,
    toolWearMin: 38.0,
    operatingHours: 1412.0,
    productionCount: 0,
    queueSize: 4,
    bufferCapacity: 20,
    lastEnergyKwh: 11.4,
    maintenanceRemainingTicks: 0,
    frozenSensorReading: null,
  },
  'ASM-001': {
    equipmentId: 'ASM-001',
    nominalCycleSec: 36.0,
    baseTemp: 46.5,
    baseVib: 1.6,
    baseRpm: 1520,
    baseTorque: 41.0,
    baseCurrent: 13.0,
    hiddenFaultMode: 'NORMAL',
    hiddenDegradationLevel: 0.06,
    degradationRatePerTick: 0.0,
    toolWearMin: 52.0,
    operatingHours: 1620.0,
    productionCount: 0,
    queueSize: 6,
    bufferCapacity: 15,
    lastEnergyKwh: 12.8,
    maintenanceRemainingTicks: 0,
    frozenSensorReading: null,
  },
  'PKG-001': {
    equipmentId: 'PKG-001',
    nominalCycleSec: 32.73,
    baseTemp: 39.0,
    baseVib: 1.2,
    baseRpm: 1600,
    baseTorque: 32.0,
    baseCurrent: 9.8,
    hiddenFaultMode: 'NORMAL',
    hiddenDegradationLevel: 0.03,
    degradationRatePerTick: 0.0,
    toolWearMin: 28.0,
    operatingHours: 1180.0,
    productionCount: 0,
    queueSize: 3,
    bufferCapacity: 20,
    lastEnergyKwh: 8.4,
    maintenanceRemainingTicks: 0,
    frozenSensorReading: null,
  },
};

let machineStates: Record<string, HiddenMachineSimState> = cloneInitialStates();

function cloneInitialStates(): Record<string, HiddenMachineSimState> {
  return JSON.parse(JSON.stringify(DEFAULT_MACHINE_STATES));
}

function jitter(span: number): number {
  return (rng() - 0.5) * 2 * span;
}

export function getSimulationClock() {
  return {
    tick: simTick,
    simulationClockIso: new Date(simClockMs).toISOString(),
    seed: currentSeed,
    speedMultiplier,
    running: isRunning,
  };
}

export function getSimulatorStatus(includeGroundTruth = false): SimulatorStatusSnapshot {
  return {
    running: isRunning,
    seed: currentSeed,
    speedMultiplier,
    tick: simTick,
    simulationClockIso: new Date(simClockMs).toISOString(),
    machines: Object.values(machineStates).map((m) => ({
      equipmentId: m.equipmentId,
      operatingHours: parseFloat(m.operatingHours.toFixed(2)),
      productionCount: m.productionCount,
      queueSize: m.queueSize,
      toolWearMin: parseFloat(m.toolWearMin.toFixed(1)),
      maintenanceRemainingTicks: m.maintenanceRemainingTicks,
      ...(includeGroundTruth
        ? {
            hiddenFaultMode: m.hiddenFaultMode,
            hiddenDegradationLevel: parseFloat(m.hiddenDegradationLevel.toFixed(3)),
          }
        : {}),
    })),
  };
}

export async function injectFault(
  equipmentId: string,
  faultMode: ManufacturingFaultMode,
  degradationRate = 0.14
) {
  const state = machineStates[equipmentId];
  if (!state) {
    throw new Error(`Simulator does not manage manufacturing machine ${equipmentId}`);
  }

  state.hiddenFaultMode = faultMode;
  state.degradationRatePerTick = degradationRate;

  if (faultMode === 'MAINTENANCE_RECOVERY') {
    state.maintenanceRemainingTicks = 2;
  } else if (faultMode === 'MACHINE_BREAKDOWN') {
    state.hiddenDegradationLevel = 1.0;
  } else if (faultMode === 'NORMAL') {
    state.hiddenDegradationLevel = 0.03;
    state.degradationRatePerTick = 0;
    state.frozenSensorReading = null;
  } else {
    state.hiddenDegradationLevel = Math.max(state.hiddenDegradationLevel, 0.22);
  }

  const eq = await prisma.equipment.findUnique({ where: { equipmentId } });
  if (eq) {
    if (faultMode === 'NORMAL' || faultMode === 'MAINTENANCE_RECOVERY') {
      await prisma.faultEvent.updateMany({
        where: { equipmentId: eq.id, active: true },
        data: { active: false, resolvedAt: new Date() },
      });
    } else {
      await prisma.faultEvent.create({
        data: {
          equipmentId: eq.id,
          faultType: faultMode,
          severity: faultMode === 'MACHINE_BREAKDOWN' ? 'Critical' : 'Warning',
          source: 'SIMULATOR_INJECTED',
          isHiddenGroundTruth: true,
          details: `Injected trajectory mode ${faultMode} (rate=${degradationRate}/tick) at tick ${simTick}.`,
          active: true,
        },
      });
    }
  }

  return getSimulatorStatus(true);
}

/**
 * Advances the deterministic simulation by 1 tick (30s simulated time),
 * computing time-dependent degradation trajectories, serial buffer flows,
 * observable sensor readings, and crane telemetry.
 */
export async function stepSimulationTick() {
  simTick += 1;
  simClockMs += 30_000; // consistent 30-second simulation clock step
  const clockIso = new Date(simClockMs).toISOString();

  const order = ['CNC-001', 'ASM-001', 'PKG-001'];
  const tickSnapshots: any[] = [];

  // Advance hidden degradation trajectories first
  for (const eqCode of order) {
    const m = machineStates[eqCode];
    if (!m) continue;

    if (m.hiddenFaultMode === 'MAINTENANCE_RECOVERY') {
      if (m.maintenanceRemainingTicks > 0) {
        m.maintenanceRemainingTicks -= 1;
      }
      if (m.maintenanceRemainingTicks === 0) {
        m.hiddenFaultMode = 'NORMAL';
        m.hiddenDegradationLevel = 0.03;
        m.degradationRatePerTick = 0.0;
        m.toolWearMin = 10.0;
        m.frozenSensorReading = null;
      }
    } else if (m.hiddenFaultMode !== 'NORMAL') {
      m.hiddenDegradationLevel = Math.min(1.0, m.hiddenDegradationLevel + m.degradationRatePerTick);
    }
  }

  // Serial flow & buffer propagation across CNC-001 -> ASM-001 -> PKG-001
  const cnc = machineStates['CNC-001'];
  const asm = machineStates['ASM-001'];
  const pkg = machineStates['PKG-001'];

  // Compute each machine's observable telemetry and cycle capacity
  const perMachineData: Record<string, { payload: TelemetryPayload; unitsCompleted: number }> = {};

  for (let idx = 0; idx < order.length; idx++) {
    const eqCode = order[idx];
    const m = machineStates[eqCode];
    const d = m.hiddenDegradationLevel;

    let temp = m.baseTemp + jitter(1.2);
    let vib = m.baseVib + jitter(0.18);
    let rpm = m.baseRpm + jitter(22);
    let torque = m.baseTorque + jitter(1.8);
    let current = m.baseCurrent + jitter(0.5);
    let cycleSec = m.nominalCycleSec + jitter(0.8);
    let sensorHealth = 99.5;
    let isStale = false;
    let opStatus: string = 'NORMAL';

    if (m.hiddenFaultMode === 'MAINTENANCE_RECOVERY') {
      opStatus = 'MAINTENANCE';
      rpm = 0;
      torque = 0;
      current = 1.2;
      temp = 32.0 + jitter(0.6);
      vib = 0.2;
      cycleSec = 0;
    } else if (m.hiddenFaultMode === 'MACHINE_BREAKDOWN' || d >= 0.98) {
      opStatus = 'BREAKDOWN';
      rpm = 0;
      torque = 0;
      current = 0.4;
      temp = m.baseTemp + 32.0;
      vib = 0.1;
      cycleSec = 0;
    } else {
      switch (m.hiddenFaultMode) {
        case 'OVERHEATING':
          temp = m.baseTemp + d * 42.0 + jitter(1.0);
          current = m.baseCurrent + d * 8.5;
          cycleSec = m.nominalCycleSec * (1 + d * 0.28);
          break;
        case 'BEARING_DEGRADATION':
          vib = m.baseVib + d * 5.2 + jitter(0.25);
          temp = m.baseTemp + d * 28.0 + jitter(0.8);
          torque = m.baseTorque + d * 18.0;
          rpm = m.baseRpm * (1 - d * 0.24);
          current = m.baseCurrent + d * 6.8;
          cycleSec = m.nominalCycleSec * (1 + d * 0.55);
          break;
        case 'TOOL_WEAR':
          m.toolWearMin = Math.min(240, m.toolWearMin + 4.5 + d * 6.0);
          torque = m.baseTorque + d * 24.0;
          current = m.baseCurrent + d * 7.2;
          vib = m.baseVib + d * 2.2;
          cycleSec = m.nominalCycleSec * (1 + d * 0.35);
          break;
        case 'MOTOR_OVERLOAD':
          current = m.baseCurrent + d * 13.0;
          torque = m.baseTorque + d * 26.0;
          rpm = m.baseRpm * (1 - d * 0.28);
          temp = m.baseTemp + d * 24.0;
          cycleSec = m.nominalCycleSec * (1 + d * 0.40);
          break;
        case 'SPEED_DEGRADATION':
          rpm = m.baseRpm * (1 - d * 0.42);
          cycleSec = m.nominalCycleSec * (1 + d * 0.65);
          break;
        case 'PRODUCTION_BLOCKAGE':
          opStatus = 'BLOCKED';
          rpm = 200;
          cycleSec = 0;
          break;
        case 'SENSOR_FAILURE':
          if (m.frozenSensorReading === null) m.frozenSensorReading = temp;
          temp = m.frozenSensorReading;
          sensorHealth = 28.0;
          isStale = true;
          opStatus = 'WARNING';
          break;
        default:
          m.toolWearMin = Math.min(220, m.toolWearMin + 0.4);
          break;
      }

      if (opStatus === 'NORMAL') {
        if (d >= 0.65 || temp >= 78 || vib >= 4.6) opStatus = 'CRITICAL';
        else if (d >= 0.30 || temp >= 70 || vib >= 3.4) opStatus = 'WARNING';
      }
    }

    // Check upstream starvation / downstream blockage
    if (eqCode === 'CNC-001' && opStatus !== 'MAINTENANCE' && opStatus !== 'BREAKDOWN') {
      if (asm.queueSize >= asm.bufferCapacity) {
        opStatus = 'BLOCKED';
        cycleSec = 0;
      }
    }
    if (eqCode === 'ASM-001' && opStatus !== 'MAINTENANCE' && opStatus !== 'BREAKDOWN') {
      if (pkg.queueSize >= pkg.bufferCapacity) {
        opStatus = 'BLOCKED';
        cycleSec = 0;
      } else if (m.queueSize <= 0) {
        opStatus = 'STARVED';
        cycleSec = 0;
      }
    }
    if (eqCode === 'PKG-001' && opStatus !== 'MAINTENANCE' && opStatus !== 'BREAKDOWN') {
      if (m.queueSize <= 0) {
        opStatus = 'STARVED';
        cycleSec = 0;
      }
    }

    const unitsPer30s = cycleSec > 0 ? 30.0 / cycleSec : 0;
    const completed = Math.floor(unitsPer30s + rng() * 0.49);
    if (opStatus !== 'MAINTENANCE' && opStatus !== 'BREAKDOWN' && opStatus !== 'BLOCKED' && opStatus !== 'STARVED') {
      m.operatingHours += 30 / 3600;
      m.productionCount += completed;
    }

    const energyKwh = parseFloat((current * 0.72 + (rpm > 0 ? 2.1 : 0.2)).toFixed(2));
    m.lastEnergyKwh = energyKwh;

    perMachineData[eqCode] = {
      unitsCompleted: completed,
      payload: {
        equipmentId: eqCode,
        environment: 'manufacturing',
        dataSource: 'VIRTUAL_SIM',
        simulationTick: simTick,
        simulationClockIso: clockIso,
        timestamp: new Date().toISOString(),
        isStale,
        temperature: parseFloat(temp.toFixed(2)),
        motorTemperature: parseFloat(temp.toFixed(2)),
        vibration: parseFloat(vib.toFixed(2)),
        rpm: Math.round(rpm),
        torque: parseFloat(torque.toFixed(2)),
        toolWear: parseFloat(m.toolWearMin.toFixed(1)),
        motorCurrent: parseFloat(current.toFixed(2)),
        cycleTimeSec: parseFloat(cycleSec.toFixed(2)),
        productionCount: m.productionCount,
        queueSize: m.queueSize,
        engineHours: parseFloat(m.operatingHours.toFixed(2)),
        energyKwh,
        sensorHealth,
        operatingStatus: opStatus,
      },
    };
  }

  // Update buffers between serial stations
  const cncOut = perMachineData['CNC-001'].unitsCompleted;
  const asmOut = Math.min(asm.queueSize + cncOut, perMachineData['ASM-001'].unitsCompleted);
  const pkgOut = Math.min(pkg.queueSize + asmOut, perMachineData['PKG-001'].unitsCompleted);

  cnc.queueSize = 4; // raw stock always available at inlet
  asm.queueSize = Math.max(0, Math.min(asm.bufferCapacity, asm.queueSize + cncOut - asmOut));
  pkg.queueSize = Math.max(0, Math.min(pkg.bufferCapacity, pkg.queueSize + asmOut - pkgOut));

  perMachineData['CNC-001'].payload.queueSize = cnc.queueSize;
  perMachineData['ASM-001'].payload.queueSize = asm.queueSize;
  perMachineData['PKG-001'].payload.queueSize = pkg.queueSize;

  // Persist MachineDependency WIP counts
  const line = await prisma.productionLine.findUnique({ where: { code: 'LINE-A-01' } });
  if (line) {
    const cncEq = await prisma.equipment.findUnique({ where: { equipmentId: 'CNC-001' } });
    const asmEq = await prisma.equipment.findUnique({ where: { equipmentId: 'ASM-001' } });
    const pkgEq = await prisma.equipment.findUnique({ where: { equipmentId: 'PKG-001' } });
    if (cncEq && asmEq) {
      await prisma.machineDependency.updateMany({
        where: { productionLineId: line.id, upstreamEquipmentId: cncEq.id, downstreamEquipmentId: asmEq.id },
        data: { currentWip: asm.queueSize },
      });
    }
    if (asmEq && pkgEq) {
      await prisma.machineDependency.updateMany({
        where: { productionLineId: line.id, upstreamEquipmentId: asmEq.id, downstreamEquipmentId: pkgEq.id },
        data: { currentWip: pkg.queueSize },
      });
    }
  }

  // Ingest observable telemetry into TwinSense pipeline
  for (const eqCode of order) {
    const res = await ingestTelemetry(perMachineData[eqCode].payload);
    tickSnapshots.push(res.twinState);
  }

  // Also keep CRANE-MAX-101 19-channel telemetry running cleanly
  const crane = await prisma.equipment.findFirst({
    where: { OR: [{ equipmentId: 'CRANE-MAX-101' }, { type: 'Tower Crane' }] },
  });
  if (crane) {
    const isOverloadBreach = rng() < 0.12;
    const isWindBreach = rng() < 0.06;
    const weight = isOverloadBreach ? Math.floor(11500 + rng() * 1000) : Math.floor(7200 + rng() * 2100);
    const windSpeed = isWindBreach ? parseFloat((48.0 + rng() * 5).toFixed(1)) : parseFloat((18.0 + rng() * 14).toFixed(1));
    const cranePayload: TelemetryPayload = {
      equipmentId: crane.id,
      environment: 'heavy-equipment',
      dataSource: 'VIRTUAL_SIM',
      simulationTick: simTick,
      simulationClockIso: clockIso,
      weight,
      boomAngle: parseFloat((42.5 + rng() * 15).toFixed(1)),
      workingRadius: parseFloat((24.0 + rng() * 12).toFixed(1)),
      hookHeight: parseFloat((18.5 + rng() * 12).toFixed(1)),
      hydraulicPressure: isOverloadBreach ? 3150.0 : parseFloat((2450.0 + rng() * 200).toFixed(1)),
      motorTemperature: parseFloat((65.0 + rng() * 12).toFixed(1)),
      engineHours: parseFloat((1850.5 + simTick * 0.01).toFixed(1)),
      fuelLevel: parseFloat((78.0 - (simTick % 500) * 0.02).toFixed(1)),
      windSpeed,
      outriggerStatus: 'DEPLOYED_LOCKED',
      brakeStatus: isOverloadBreach ? 'SLIPPING_WARNING' : 'ENGAGED_NORMAL',
      wireRopeTension: parseFloat((45.2 + weight / 300).toFixed(1)),
      swingAngle: parseFloat((rng() * 360).toFixed(1)),
      alarmStatus: isOverloadBreach ? 'OVERLOAD_WARNING' : 'NORMAL',
      emergencyStopStatus: 'NORMAL',
      sensorHealth: 99.5,
      lat: crane.lat + (rng() - 0.5) * 0.0003,
      lng: crane.lng + (rng() - 0.5) * 0.0003,
    };
    await evaluateCompliance(cranePayload);
  }

  if (broadcastHook) {
    broadcastHook({
      type: 'TWIN_STATE_SYNC',
      clock: getSimulationClock(),
      twins: tickSnapshots,
    });
  }

  // Bound Telemetry & ProductionMetric history in SQLite every 25 ticks (never pruning AuditLog)
  if (simTick % 25 === 0) {
    const maxRows = ENV.MAX_TELEMETRY_ROWS;
    const totalTel = await prisma.telemetry.count();
    if (totalTel > maxRows) {
      const excess = totalTel - maxRows;
      const oldRows = await prisma.telemetry.findMany({
        where: { violations: { none: {} }, tamperingLogs: { none: {} } },
        orderBy: { timestamp: 'asc' },
        take: excess,
        select: { id: true },
      });
      if (oldRows.length > 0) {
        await prisma.telemetry.deleteMany({
          where: { id: { in: oldRows.map((r) => r.id) } },
        });
      }
    }
  }

  return { clock: getSimulationClock(), twins: tickSnapshots };
}

export function controlSimulator(options: {
  action: 'start' | 'pause' | 'reset' | 'step';
  seed?: number;
  speedMultiplier?: number;
}) {
  if (typeof options.seed === 'number') {
    currentSeed = options.seed;
    rng = createSeededRng(currentSeed);
  }
  if (typeof options.speedMultiplier === 'number' && options.speedMultiplier >= 0.25 && options.speedMultiplier <= 10) {
    speedMultiplier = options.speedMultiplier;
    if (isRunning) {
      stopTelemetrySimulator();
      startTelemetrySimulator();
    }
  }

  if (options.action === 'pause') {
    stopTelemetrySimulator();
  } else if (options.action === 'start') {
    startTelemetrySimulator();
  } else if (options.action === 'reset') {
    stopTelemetrySimulator();
    simTick = 0;
    simClockMs = Date.parse('2026-12-14T08:00:00.000Z');
    machineStates = cloneInitialStates();
    rng = createSeededRng(currentSeed);
  }

  return getSimulatorStatus(false);
}

export function startTelemetrySimulator() {
  if (simulatorInterval) return;
  isRunning = true;
  const intervalMs = Math.max(800, Math.round(ENV.SIMULATOR_INTERVAL_MS / speedMultiplier));
  console.log(`🏭 TwinSense Trajectory Simulator started (seed=${currentSeed}, interval=${intervalMs}ms, speed=${speedMultiplier}x)...`);

  simulatorInterval = setInterval(async () => {
    try {
      await stepSimulationTick();
    } catch (err) {
      console.error('Error in TwinSense Simulator tick:', err);
    }
  }, intervalMs);
}

export function stopTelemetrySimulator() {
  if (simulatorInterval) {
    clearInterval(simulatorInterval);
    simulatorInterval = null;
  }
  isRunning = false;
  console.log('🛑 TwinSense Telemetry Simulator paused/stopped.');
}

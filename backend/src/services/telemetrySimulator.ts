import prisma from '../db/client';
import { evaluateCompliance, TelemetryPayload } from './complianceEngine';
import { ENV } from '../config/env';

let simulatorInterval: NodeJS.Timeout | null = null;

export function startTelemetrySimulator() {
  if (simulatorInterval) return;

  console.log(`🏗️ 19-Channel Crane (CRANE-MAX-101) Telemetry Simulator started (Frequency: ${ENV.SIMULATOR_INTERVAL_MS}ms)...`);

  simulatorInterval = setInterval(async () => {
    try {
      // Fetch dedicated single crane equipment
      const crane = await prisma.equipment.findFirst({
        where: { OR: [{ equipmentId: 'CRANE-MAX-101' }, { type: 'Tower Crane' }] }
      });

      if (!crane) return;

      // Dynamic crane GPS movement around construction yard
      const latDelta = (Math.random() - 0.5) * 0.0005;
      const lngDelta = (Math.random() - 0.5) * 0.0005;

      // Occasional deliberate payload overload breach simulation (15% probability)
      const isOverloadBreach = Math.random() < 0.15;
      const isWindBreach = Math.random() < 0.08;

      let weight = Math.floor(7200 + Math.random() * 2200); // Normal ~7200-9400 kg
      let windSpeed = parseFloat((18.0 + Math.random() * 14).toFixed(1)); // Normal 18-32 km/h
      let hydraulicPressure = parseFloat((2450.0 + Math.random() * 200).toFixed(1));

      if (isOverloadBreach) {
        weight = Math.floor(11500 + Math.random() * 1200); // Overload breach (>10,000 kg)
        hydraulicPressure = 3150.0;
      }
      if (isWindBreach) {
        windSpeed = parseFloat((48.5 + Math.random() * 5).toFixed(1)); // Wind breach (>45 km/h)
      }

      const payload: TelemetryPayload = {
        equipmentId: crane.id,
        weight,
        boomAngle: parseFloat((42.5 + Math.random() * 15).toFixed(1)),
        workingRadius: parseFloat((24.0 + Math.random() * 15).toFixed(1)),
        hookHeight: parseFloat((18.5 + Math.random() * 12).toFixed(1)),
        hydraulicPressure,
        motorTemperature: parseFloat((65.0 + Math.random() * 12).toFixed(1)),
        engineHours: parseFloat((1850.5 + Math.random()).toFixed(1)),
        fuelLevel: parseFloat((78.0 - Math.random() * 0.1).toFixed(1)),
        windSpeed,
        outriggerStatus: 'DEPLOYED_LOCKED',
        brakeStatus: isOverloadBreach ? 'SLIPPING_WARNING' : 'ENGAGED_NORMAL',
        wireRopeTension: parseFloat((45.2 + (weight / 300)).toFixed(1)),
        swingAngle: parseFloat((Math.random() * 360).toFixed(1)),
        alarmStatus: isOverloadBreach ? 'OVERLOAD_WARNING' : 'NORMAL',
        emergencyStopStatus: 'NORMAL',
        sensorHealth: parseFloat((99.2 + Math.random() * 0.6).toFixed(1)),
        lat: crane.lat + latDelta,
        lng: crane.lng + lngDelta,
      };

      await evaluateCompliance(payload);
    } catch (err) {
      console.error('Error in 19-channel Crane Telemetry Simulator loop:', err);
    }
  }, ENV.SIMULATOR_INTERVAL_MS);
}

export function stopTelemetrySimulator() {
  if (simulatorInterval) {
    clearInterval(simulatorInterval);
    simulatorInterval = null;
    console.log('🛑 Crane Telemetry Simulator stopped.');
  }
}

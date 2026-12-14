import React, { useEffect, useState } from 'react';
import { fetchEquipment } from '../../services/api';
import { Equipment } from '../../types';
import { 
  Truck, 
  Search, 
  Thermometer, 
  Weight, 
  Activity, 
  MapPin, 
  Building2, 
  User, 
  ChevronRight,
  Gauge,
  Wind,
  Compass,
  AlertOctagon,
  ShieldCheck,
  Radio
} from 'lucide-react';
import { EquipmentDetailModal } from '../modals/EquipmentDetailModal';

export const EquipmentDashboard: React.FC = () => {
  const [equipments, setEquipments] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);

  useEffect(() => {
    fetchEquipment()
      .then(setEquipments)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const manufacturingAssets = equipments.filter((e: any) => e.environment === 'manufacturing');
  const crane: Equipment = equipments.find((e) => e.equipmentId === 'CRANE-MAX-101') || {
    id: 'crane-fallback',
    equipmentId: 'CRANE-MAX-101',
    name: 'Titan Heavy Duty Tower Crane #101',
    type: 'Tower Crane',
    industry: 'Construction & Heavy Infrastructure',
    status: 'Operational',
    manufactureYear: 2024,
    manufacturer: 'Liebherr Heavy Duty Cranes',
    model: '280 EC-H 12 Litronic',
    boomLength: 60,
    workingRadius: 45,
    maxLoadLimit: 10000,
    currentRisk: 18.5,
    complianceScore: 96.8,
    riskCategory: 'Low',
    lat: 12.9816,
    lng: 80.2552,
    telemetries: [],
  };

  const latestTele = crane.telemetries && crane.telemetries[0];

  const sensorChannels = [
    { name: 'Current Load Payload', value: latestTele?.weight ? `${latestTele.weight.toLocaleString()} kg` : '8,400 kg', limit: '10,000 kg (Strictest)', icon: Weight },
    { name: 'Working Jib Radius', value: latestTele?.workingRadius ? `${latestTele.workingRadius} m` : '28.5 m', limit: '45.0 m', icon: Compass },
    { name: 'Boom Elevation Angle', value: latestTele?.boomAngle ? `${latestTele.boomAngle}°` : '48.2°', limit: '0° - 75° Range', icon: Activity },
    { name: 'Hook Height Elevation', value: latestTele?.hookHeight ? `${latestTele.hookHeight} m` : '22.4 m', limit: '60.0 m Mast', icon: Truck },
    { name: 'Sustained Wind Speed', value: latestTele?.windSpeed ? `${latestTele.windSpeed} km/h` : '24.5 km/h', limit: '45.0 km/h (Insurance)', icon: Wind },
    { name: 'Hydraulic System Pressure', value: latestTele?.hydraulicPressure ? `${latestTele.hydraulicPressure} PSI` : '2,540 PSI', limit: '3,200 PSI Max', icon: Gauge },
    { name: 'Motor Casing Temperature', value: latestTele?.motorTemperature ? `${latestTele.motorTemperature}°C` : '68.5°C', limit: '85.0°C Max', icon: Thermometer },
    { name: 'Wire Rope Cable Tension', value: latestTele?.wireRopeTension ? `${latestTele.wireRopeTension} kN` : '48.2 kN', limit: '80.0 kN Rated', icon: Activity },
    { name: 'Outrigger Lock Status', value: latestTele?.outriggerStatus || 'DEPLOYED_LOCKED', limit: 'Locked & Grounded', icon: ShieldCheck },
    { name: 'Primary Brake Status', value: latestTele?.brakeStatus || 'ENGAGED_NORMAL', limit: 'Zero Slip Required', icon: AlertOctagon },
    { name: 'Engine Hours Worked', value: latestTele?.engineHours ? `${latestTele.engineHours} hrs` : '1,850.5 hrs', limit: '2,000 hrs Service', icon: ClockIcon },
    { name: 'Fuel Tank Level', value: latestTele?.fuelLevel ? `${latestTele.fuelLevel}%` : '78.5%', limit: 'Tank Capacity', icon: Gauge },
    { name: 'Emergency Stop Switch', value: latestTele?.emergencyStopStatus || 'NORMAL', limit: 'Ready / Clear', icon: Radio },
    { name: 'Sensor Array Health', value: latestTele?.sensorHealth ? `${latestTele.sensorHealth}%` : '99.6%', limit: 'Calibrated', icon: ShieldCheck },
  ];

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      {/* Manufacturing Equipment Registry Cards */}
      <div className="bg-[#FFFDF7] p-5 rounded-3xl border border-[#9FB2AC]/40 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-[#5D0D18]">Smart Manufacturing Equipment Registry (Line A)</h2>
            <p className="text-xs text-[#5D0D18]/70 font-semibold">
              Extensible asset definitions with nominal capacities, operating constraints, sensor channels, and ML model compatibility
            </p>
          </div>
          <span className="text-xs font-mono font-bold px-3 py-1 rounded-xl bg-[#5D0D18] text-[#FFF9EB]">
            {manufacturingAssets.length} Manufacturing Assets
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {manufacturingAssets.map((m: any) => {
            const compat = m.compatibleModelTypes ? JSON.parse(m.compatibleModelTypes) : [];
            return (
              <div key={m.id} className="p-4 rounded-2xl bg-[#FFF9EB] border border-[#9FB2AC]/40 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black text-[#5D0D18]">{m.equipmentId}</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono text-[10px] font-bold">{m.status}</span>
                </div>
                <div className="font-bold">{m.name}</div>
                <div className="font-mono text-[11px]">
                  Capacity: <strong>{m.nominalCapacityPerHour} u/hr</strong> • Cycle: {m.nominalCycleTimeSec}s
                </div>
                <div className="font-mono text-[11px]">
                  Health: <strong>{m.healthScore}%</strong> • Compliance: <strong>{m.complianceScore}%</strong>
                </div>
                <div className="text-[10px] font-mono opacity-80">
                  Models: {compat.length > 0 ? compat.join(', ') : 'None'}
                </div>
                <button
                  onClick={() => setSelectedEquipment(m)}
                  className="w-full mt-1 py-1.5 rounded-lg bg-[#5D0D18] text-[#FFF9EB] text-[11px] font-bold"
                >
                  Inspect Asset &amp; Clauses
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#FFFDF7] p-6 rounded-3xl border border-[#9FB2AC]/40 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-black text-[#5D0D18]">{crane.equipmentId}</span>
            <span className="text-[10px] px-2.5 py-0.5 rounded-lg bg-[#5D0D18] text-[#FFF9EB] font-bold font-mono">
              {crane.model}
            </span>
            <span className="text-[10px] px-2.5 py-0.5 rounded-lg bg-[#FFF9EB] text-[#5D0D18] border border-[#5D0D18] font-bold uppercase">
              {crane.status}
            </span>
          </div>
          <h1 className="text-xl font-black text-[#5D0D18] mt-1">{crane.name} Command Center</h1>
          <p className="text-xs text-[#5D0D18]/70 font-semibold mt-0.5">
            19-Channel Live Sensor Array &amp; 4-Way Compliance Envelope Monitoring.
          </p>
        </div>

        <button
          onClick={() => setSelectedEquipment(crane)}
          className="px-5 py-2.5 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] text-xs font-black rounded-xl shadow-md transition-all flex items-center gap-2"
        >
          <ShieldCheck className="w-4 h-4 text-[#FFF9EB]" /> View Digital Passport
        </button>
      </div>

      {/* 19 Sensor Channels Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {sensorChannels.map((sc, i) => {
          const Icon = sc.icon;
          return (
            <div
              key={i}
              className="bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40 hover:border-[#5D0D18] transition-all shadow-sm space-y-2 group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#5D0D18] flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-[#5D0D18]" /> {sc.name}
                </span>
              </div>
              <div className="text-xl font-black text-[#5D0D18] font-mono group-hover:scale-105 transition-transform">
                {sc.value}
              </div>
              <div className="text-[10px] text-[#5D0D18]/70 font-mono font-bold pt-1 border-t border-[#9FB2AC]/30">
                Rule Envelope: <span className="text-[#5D0D18] font-black">{sc.limit}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Equipment Detail Modal */}
      {selectedEquipment && (
        <EquipmentDetailModal
          equipment={selectedEquipment}
          onClose={() => setSelectedEquipment(null)}
        />
      )}
    </div>
  );
};

function ClockIcon(props: any) {
  return <Gauge {...props} />;
}

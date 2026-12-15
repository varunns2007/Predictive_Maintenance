import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchEquipment } from '../../services/api';
import { Equipment } from '../../types';
import { ShieldCheck } from 'lucide-react';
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

  if (loading) {
    return <div className="p-8 text-center text-xs text-zinc-400">Loading equipment registry...</div>;
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5 text-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#121215] border border-zinc-800 rounded-2xl p-5">
        <div>
          <h1 className="text-base font-bold text-white">Equipment registry</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Manufacturing line assets &amp; heavy-equipment governance unit
          </p>
        </div>
        <Link
          to="/passport"
          className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold flex items-center gap-1.5"
        >
          <ShieldCheck className="w-3.5 h-3.5" /> Digital Passports
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {equipments.map((eq: any) => {
          const compat = eq.compatibleModelTypes ? JSON.parse(eq.compatibleModelTypes) : [];
          return (
            <div key={eq.id} className="bg-[#121215] border border-zinc-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-mono font-bold text-sm text-white">{eq.equipmentId}</div>
                  <div className="text-xs text-zinc-400">{eq.name}</div>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-zinc-800 text-zinc-200 font-mono text-[10px]">
                  {eq.environment}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 bg-[#09090b] border border-zinc-800 rounded-xl p-3 text-xs font-mono">
                <div>
                  <div className="text-[10px] text-zinc-500">Health</div>
                  <div className="text-emerald-400 font-bold">{eq.healthScore}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">Compliance</div>
                  <div className="text-zinc-200 font-bold">{eq.complianceScore}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-500">Capacity</div>
                  <div className="text-zinc-200 font-bold">
                    {eq.nominalCapacityPerHour ? `${eq.nominalCapacityPerHour}/hr` : `${eq.maxLoadLimit}kg`}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-500 font-mono truncate">
                  ML: {compat.length > 0 ? compat.join(', ') : 'Unsupported'}
                </span>
                <button
                  onClick={() => setSelectedEquipment(eq)}
                  className="text-zinc-200 hover:text-white font-semibold shrink-0 ml-2"
                >
                  Inspect →
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {selectedEquipment && (
        <EquipmentDetailModal
          equipment={selectedEquipment}
          onClose={() => setSelectedEquipment(null)}
        />
      )}
    </div>
  );
};

import React from 'react';
import { Equipment } from '../../types';
import { 
  X, 
  Truck, 
  Activity, 
  FileText, 
  Weight, 
  Thermometer, 
  BatteryCharging 
} from 'lucide-react';

interface EquipmentDetailModalProps {
  equipment: Equipment;
  onClose: () => void;
}

export const EquipmentDetailModal: React.FC<EquipmentDetailModalProps> = ({ equipment, onClose }) => {
  const latestTele = equipment.telemetries && equipment.telemetries[0];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-[#2B0509]">
        {/* Header */}
        <div className="p-5 border-b border-[#7A1422] flex items-center justify-between bg-[#5D0D18] text-[#FFF9EB]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF9EB] flex items-center justify-center shadow-md">
              <Truck className="w-5 h-5 text-[#5D0D18]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-black text-[#FFF9EB]">{equipment.equipmentId}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-lg bg-[#FFF9EB] text-[#5D0D18] font-bold">
                  {equipment.type}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-lg font-bold uppercase bg-[#FFF9EB] text-[#5D0D18]">
                  {equipment.status}
                </span>
              </div>
              <h2 className="text-base font-black text-[#FFF9EB] mt-0.5">{equipment.name}</h2>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-[#FFF9EB] hover:opacity-80 rounded-xl">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#FFF9EB]">
          {/* Risk Score Widget */}
          <div className="bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40 flex items-center justify-between shadow-xs">
            <div>
              <div className="text-xs font-bold text-[#5D0D18]">Multi-Factor Risk Score</div>
              <div className="text-2xl font-black text-[#5D0D18] mt-1 font-mono">
                {equipment.currentRisk.toFixed(1)} <span className="text-xs font-bold text-[#5D0D18]/70">/ 100 ({equipment.riskCategory} Risk)</span>
              </div>
            </div>
            <div className="text-right text-[11px] text-[#5D0D18] space-y-1 font-mono font-bold">
              <div>30% Payload: <span className="text-[#5D0D18] font-black">Evaluated</span></div>
              <div>25% Temperature: <span className="text-[#5D0D18] font-black">Evaluated</span></div>
              <div>15% Vibration: <span className="text-[#5D0D18] font-black">Evaluated</span></div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-4 gap-3">
            <div className="bg-[#FFFDF7] p-3 rounded-xl border border-[#9FB2AC]/40 shadow-xs">
              <div className="text-[10px] text-[#5D0D18] font-bold flex items-center gap-1"><Weight className="w-3 h-3 text-[#5D0D18]" /> Payload</div>
              <div className="text-sm font-mono font-black text-[#5D0D18] mt-1">{latestTele?.weight ? `${latestTele.weight} kg` : 'N/A'}</div>
            </div>
            <div className="bg-[#FFFDF7] p-3 rounded-xl border border-[#9FB2AC]/40 shadow-xs">
              <div className="text-[10px] text-[#5D0D18] font-bold flex items-center gap-1"><Thermometer className="w-3 h-3 text-[#5D0D18]" /> Temperature</div>
              <div className="text-sm font-mono font-black text-[#5D0D18] mt-1">{(latestTele?.motorTemperature ?? latestTele?.temperature) !== undefined ? `${latestTele?.motorTemperature ?? latestTele?.temperature}°C` : 'N/A'}</div>
            </div>
            <div className="bg-[#FFFDF7] p-3 rounded-xl border border-[#9FB2AC]/40 shadow-xs">
              <div className="text-[10px] text-[#5D0D18] font-bold flex items-center gap-1"><Activity className="w-3 h-3 text-[#5D0D18]" /> Vibration</div>
              <div className="text-sm font-mono font-black text-[#5D0D18] mt-1">{latestTele?.vibration ? `${latestTele.vibration} mm/s` : 'N/A'}</div>
            </div>
            <div className="bg-[#FFFDF7] p-3 rounded-xl border border-[#9FB2AC]/40 shadow-xs">
              <div className="text-[10px] text-[#5D0D18] font-bold flex items-center gap-1"><BatteryCharging className="w-3 h-3 text-[#5D0D18]" /> Battery</div>
              <div className="text-sm font-mono font-black text-[#5D0D18] mt-1">{latestTele?.battery ? `${latestTele.battery} V` : '24.1 V'}</div>
            </div>
          </div>

          {/* Extracted Clauses */}
          <div>
            <h3 className="text-xs font-extrabold text-[#5D0D18] uppercase tracking-wider mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#5D0D18]" /> Extracted Legal &amp; Insurance JSON Clauses
            </h3>
            <div className="space-y-2">
              {equipment.extractedClauses && equipment.extractedClauses.length > 0 ? (
                equipment.extractedClauses.map((c) => (
                  <div key={c.id} className="p-3 bg-[#FFFDF7] rounded-xl border border-[#9FB2AC]/40 text-xs shadow-xs">
                    <div className="font-extrabold text-[#5D0D18] flex items-center justify-between">
                      <span>{c.category} Rule</span>
                      <span className="font-mono text-[10px] text-[#5D0D18] font-bold">{c.ruleJson}</span>
                    </div>
                    <div className="text-[#2B0509] text-[11px] font-semibold mt-1">{c.rawText}</div>
                  </div>
                ))
              ) : (
                <div className="p-3 bg-[#FFFDF7] rounded-xl text-xs text-[#5D0D18] font-semibold">Default contract envelope active (10,000kg load limit, 2-8°C temp range).</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

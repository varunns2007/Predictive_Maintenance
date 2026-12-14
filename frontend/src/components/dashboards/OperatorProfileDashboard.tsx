import React, { useEffect, useState } from 'react';
import { fetchOperators } from '../../services/api';
import { Operator } from '../../types';
import { 
  User, 
  Search, 
  ShieldAlert, 
  Clock, 
  AlertTriangle, 
  Award,
  Filter
} from 'lucide-react';

export const OperatorProfileDashboard: React.FC = () => {
  const [operators, setOperators] = useState<Operator[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('All');

  useEffect(() => {
    fetchOperators()
      .then(setOperators)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = operators.filter((op) => {
    const matchesSearch = op.name.toLowerCase().includes(search.toLowerCase()) ||
                          op.badgeId.toLowerCase().includes(search.toLowerCase()) ||
                          (op.licenseNumber || '').toLowerCase().includes(search.toLowerCase());
    const matchesRisk = riskFilter === 'All' || 
                        (riskFilter === 'High' && op.riskScore >= 50) ||
                        (riskFilter === 'Safe' && op.riskScore < 50);
    return matchesSearch && matchesRisk;
  });

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#5D0D18] p-6 rounded-3xl text-[#FFF9EB] shadow-xl border border-[#7A1422]">
        <div>
          <h1 className="text-xl font-black text-[#FFF9EB] flex items-center gap-2">
            <User className="w-5 h-5 text-[#FFF9EB]" />
            Certified Operator Profiles &amp; Risk Governance Hub
          </h1>
          <p className="text-xs text-[#9FB2AC] mt-1 font-semibold">
            Directory of 100 certified heavy machinery operators. Tracks fatigue index, alarm ignore counts, overload history, and individual risk ratings.
          </p>
        </div>

        <div className="bg-[#FFF9EB] px-4 py-2 rounded-2xl border border-[#9FB2AC]/40 text-right shadow-md">
          <div className="text-[10px] text-[#5D0D18] font-mono font-black uppercase">Total Certified Fleet Operators</div>
          <div className="text-xl font-black text-[#5D0D18] font-mono">100 Operators</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5D0D18] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search 100 operators by name, badge ID, license..."
            className="w-full pl-10 pr-4 py-2 bg-[#FFF9EB] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#2B0509] font-medium placeholder:text-[#5D0D18]/50 focus:outline-none focus:border-[#5D0D18]"
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-[#5D0D18]" />
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="bg-[#FFF9EB] border border-[#9FB2AC]/50 text-xs text-[#5D0D18] font-bold rounded-xl px-3 py-2 focus:outline-none focus:border-[#5D0D18]"
            >
              <option value="All">All Operators (100)</option>
              <option value="Safe">Low Risk Operators (&lt;50)</option>
              <option value="High">High Risk Operators (&gt;=50)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Operators Grid */}
      {loading ? (
        <div className="text-center py-12 text-[#5D0D18] font-bold text-sm">Loading certified operator directory...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((op) => (
            <div
              key={op.id}
              className="bg-[#FFFDF7] rounded-2xl border border-[#9FB2AC]/40 hover:border-[#5D0D18] p-5 space-y-3.5 transition-all shadow-sm hover:shadow-md"
            >
              <div className="flex items-start justify-between border-b border-[#9FB2AC]/30 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#5D0D18] text-[#FFF9EB] flex items-center justify-center font-black text-sm shadow-md">
                    {op.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-[#5D0D18] text-sm">{op.name}</h3>
                    <div className="text-[11px] font-mono text-[#5D0D18]/70 font-bold">{op.badgeId}</div>
                  </div>
                </div>
                <span className={`px-2.5 py-1 rounded-xl text-[10px] font-mono font-black ${
                  op.riskScore >= 50 ? 'bg-[#5D0D18] text-[#FFF9EB]' : 'bg-[#FFF9EB] text-[#5D0D18] border border-[#5D0D18]/30'
                }`}>
                  RISK: {op.riskScore.toFixed(1)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-[#FFF9EB] p-3 rounded-xl border border-[#9FB2AC]/40 text-xs font-semibold text-[#5D0D18]">
                <div>
                  <span className="text-[10px] text-[#5D0D18]/70 block font-bold">Safety Rating:</span>
                  <span className="font-black font-mono text-[#5D0D18]">⭐ {op.safetyRating.toFixed(2)} / 5.0</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#5D0D18]/70 block font-bold">Compliance Rate:</span>
                  <span className="font-black font-mono text-[#5D0D18]">{op.complianceScore.toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#5D0D18]/70 block font-bold">Hours Worked:</span>
                  <span className="font-mono text-[#5D0D18] font-extrabold">{op.hoursWorked} hrs</span>
                </div>
                <div>
                  <span className="text-[10px] text-[#5D0D18]/70 block font-bold">Fatigue Index:</span>
                  <span className="font-mono text-[#5D0D18] font-extrabold">{op.fatigueIndex}%</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] pt-1 text-[#5D0D18] font-mono font-bold">
                <span>Overloads: <strong className="text-[#5D0D18]">{op.overloadCount}</strong></span>
                <span>Alarm Ignores: <strong className="text-[#5D0D18]">{op.alarmIgnoreCount}</strong></span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

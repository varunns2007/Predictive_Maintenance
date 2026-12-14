import React, { useEffect, useState } from 'react';
import { fetchViolations } from '../../services/api';
import { Violation } from '../../types';
import { 
  ShieldAlert, 
  Search, 
  Download
} from 'lucide-react';

export const ComplianceDashboard: React.FC = () => {
  const [violations, setViolations] = useState<Violation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedSeverity, setSelectedSeverity] = useState('All');
  const [selectedType, setSelectedType] = useState('All');

  useEffect(() => {
    fetchViolations()
      .then(setViolations)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const severities = ['All', 'Low', 'Medium', 'High', 'Critical'];
  const types = ['All', 'Overload', 'Cold Chain Failure', 'Compressor Disabled', 'Unauthorized Usage', 'Unsafe Operation'];

  const filtered = violations.filter(v => {
    const matchesSearch = v.description.toLowerCase().includes(search.toLowerCase()) ||
                          (v.equipment?.equipmentId || '').toLowerCase().includes(search.toLowerCase()) ||
                          v.type.toLowerCase().includes(search.toLowerCase());
    const matchesSeverity = selectedSeverity === 'All' || v.severity === selectedSeverity;
    const matchesType = selectedType === 'All' || v.type === selectedType;
    return matchesSearch && matchesSeverity && matchesType;
  });

  const exportCSV = () => {
    const headers = ['Violation ID,Equipment ID,Type,Severity,Sensor Value,Contract Limit,Operator,Time,Description'];
    const rows = filtered.map(v => 
      `"${v.id}","${v.equipment?.equipmentId || ''}","${v.type}","${v.severity}","${v.sensorValue}","${v.contractLimit}","${v.operator?.name || ''}","${new Date(v.timestamp).toLocaleString()}","${v.description.replace(/"/g, '""')}"`
    );
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `compliance_violations_export_${Date.now()}.csv`;
    a.click();
  };

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#5D0D18] p-6 rounded-3xl text-[#FFF9EB] border border-[#7A1422] shadow-xl">
        <div>
          <h1 className="text-xl font-black text-[#FFF9EB] flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#FFF9EB]" />
            Compliance Rule Violations &amp; Audit Engine
          </h1>
          <p className="text-xs text-[#9FB2AC] mt-1 font-semibold">
            Real-time evaluation of incoming sensor values against machine-readable legal contract &amp; insurance policy clauses.
          </p>
        </div>
        <button
          onClick={exportCSV}
          className="flex items-center gap-2 px-4 py-2 bg-[#FFF9EB] text-[#5D0D18] text-xs font-black rounded-xl shadow-md transition-all hover:bg-[#FFFDF7]"
        >
          <Download className="w-4 h-4 text-[#5D0D18]" /> Export CSV Audit Trail
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-[#FFFDF7] p-4 rounded-2xl border border-[#9FB2AC]/40 shadow-sm">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5D0D18] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search violations by keyword, equipment ID..."
            className="w-full pl-10 pr-4 py-2 bg-[#FFF9EB] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#2B0509] font-medium placeholder:text-[#5D0D18]/50 focus:outline-none focus:border-[#5D0D18]"
          />
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedType}
            onChange={e => setSelectedType(e.target.value)}
            className="bg-[#FFF9EB] border border-[#9FB2AC]/50 text-xs text-[#5D0D18] font-bold rounded-xl px-3 py-2 focus:outline-none focus:border-[#5D0D18]"
          >
            {types.map(t => <option key={t} value={t}>{t}</option>)}
          </select>

          <select
            value={selectedSeverity}
            onChange={e => setSelectedSeverity(e.target.value)}
            className="bg-[#FFF9EB] border border-[#9FB2AC]/50 text-xs text-[#5D0D18] font-bold rounded-xl px-3 py-2 focus:outline-none focus:border-[#5D0D18]"
          >
            {severities.map(s => <option key={s} value={s}>{s} Severity</option>)}
          </select>
        </div>
      </div>

      {/* Violations Table */}
      <div className="bg-[#FFFDF7] rounded-2xl border border-[#9FB2AC]/40 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#2B0509]">
            <thead className="bg-[#5D0D18] text-[#FFF9EB] uppercase tracking-wider text-[10px] font-bold">
              <tr>
                <th className="p-3.5">Severity</th>
                <th className="p-3.5">Equipment ID</th>
                <th className="p-3.5">Violation Type</th>
                <th className="p-3.5">Measured Sensor Value</th>
                <th className="p-3.5">Contract / Policy Limit</th>
                <th className="p-3.5">Operator</th>
                <th className="p-3.5">Timestamp</th>
                <th className="p-3.5">Payment Governance Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#9FB2AC]/20">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center p-8 text-[#5D0D18] font-bold">Loading violations audit log...</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center p-8 text-[#5D0D18]/70 font-semibold">No violations match the filter criteria.</td>
                </tr>
              ) : (
                filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-[#FFF9EB] transition-colors">
                    <td className="p-3.5">
                      <span className="px-2.5 py-1 rounded-xl text-[10px] font-black uppercase bg-[#5D0D18] text-[#FFF9EB]">
                        {v.severity}
                      </span>
                    </td>
                    <td className="p-3.5 font-mono font-black text-[#5D0D18]">
                      {v.equipment?.equipmentId || 'EQ-101'}
                    </td>
                    <td className="p-3.5 font-extrabold text-[#5D0D18]">
                      {v.type}
                    </td>
                    <td className="p-3.5 font-mono text-[#5D0D18] font-black">
                      {v.sensorValue}
                    </td>
                    <td className="p-3.5 font-mono text-[#5D0D18] font-bold">
                      {v.contractLimit}
                    </td>
                    <td className="p-3.5 text-[#5D0D18] font-semibold">
                      {v.operator?.name || 'Unassigned'}
                    </td>
                    <td className="p-3.5 font-mono text-[#5D0D18] text-[11px] font-bold">
                      {new Date(v.timestamp).toLocaleString()}
                    </td>
                    <td className="p-3.5">
                      {['Critical', 'High'].includes(v.severity) ? (
                        <span className="px-2.5 py-1 rounded-xl bg-[#5D0D18] text-[#FFF9EB] font-mono text-[10px] font-black shadow-sm">
                          FROZEN (AUTO-HELD)
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-xl bg-[#FFF9EB] text-[#5D0D18] text-[10px] font-bold border border-[#5D0D18]/30">
                          Standard Monitor
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

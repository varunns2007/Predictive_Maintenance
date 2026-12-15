import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { fetchClauses, confirmClause, rejectClause } from '../../services/api';
import { FileText, CheckCircle2, AlertTriangle, XCircle, ShieldCheck, Cpu } from 'lucide-react';

export const ClauseConfirmationView: React.FC = () => {
  const [clauses, setClauses] = useState<any[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const loadClauses = async () => {
    setLoading(true);
    try {
      const data = await fetchClauses();
      setClauses(data.clauses || []);
    } catch (err) {
      console.error('Failed to fetch clauses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClauses();
  }, []);

  const handleConfirm = async (id: string) => {
    try {
      const res = await confirmClause(id, { reviewerName: 'Compliance Officer (HITL)' });
      setActionMessage(res.message || 'Rule confirmed and activated into live compliance engine.');
      loadClauses();
      setTimeout(() => setActionMessage(null), 4000);
    } catch (err: any) {
      alert('Error confirming clause: ' + err.message);
    }
  };

  const handleReject = async (id: string) => {
    const reason = prompt('Enter reason for rejecting this clause:');
    if (!reason) return;
    try {
      const res = await rejectClause(id, { reason, reviewerName: 'Compliance Officer (HITL)' });
      setActionMessage(res.message || 'Rule rejected.');
      loadClauses();
      setTimeout(() => setActionMessage(null), 4000);
    } catch (err: any) {
      alert('Error rejecting clause: ' + err.message);
    }
  };

  const filteredClauses = clauses.filter(c => {
    if (filter === 'pending') return c.status === 'pending_review';
    if (filter === 'confirmed') return c.status === 'confirmed';
    if (filter === 'ambiguous') return c.ambiguityFlag;
    return true;
  });

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Link to="/clauses" className="px-3 py-1.5 rounded-lg bg-[#5D0D18] text-[#FFF9EB] font-bold">Contract Rules</Link>
        <Link to="/compliance" className="px-3 py-1.5 rounded-lg bg-[#FFFDF7] border border-[#9FB2AC]/50 text-[#5D0D18] font-bold">Violations Log</Link>
      </div>
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#5D0D18] p-6 rounded-3xl text-[#FFF9EB] border border-[#7A1422] shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 text-xs font-black uppercase tracking-wider bg-[#FFF9EB] text-[#5D0D18] rounded-full">
              Pillar A — NLP Engine
            </span>
            <span className="text-xs text-[#9FB2AC] font-semibold">Human-in-the-Loop (HITL) Validation</span>
          </div>
          <h1 className="text-2xl font-black text-[#FFF9EB] mt-1 flex items-center gap-2">
            <FileText className="w-6 h-6 text-[#FFF9EB]" />
            Contract-to-Rule Extraction Engine
          </h1>
          <p className="text-xs text-[#9FB2AC] font-semibold mt-1 max-w-3xl">
            Automated legal clause parser converts raw PDF contracts into machine-enforceable rules. Review and confirm extracted rules before live telemetry enforcement.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 bg-[#FFFDF7] p-1.5 rounded-2xl border border-[#9FB2AC]/40 shadow-sm shrink-0">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 text-xs font-black rounded-xl transition-all ${
              filter === 'all' ? 'bg-[#5D0D18] text-[#FFF9EB] shadow-md' : 'text-[#5D0D18] hover:bg-[#FFF9EB]'
            }`}
          >
            All ({clauses.length})
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={`px-3 py-1.5 text-xs font-black rounded-xl transition-all ${
              filter === 'pending' ? 'bg-[#5D0D18] text-[#FFF9EB] shadow-md' : 'text-[#5D0D18] hover:bg-[#FFF9EB]'
            }`}
          >
            Pending Review ({clauses.filter(c => c.status === 'pending_review').length})
          </button>
          <button
            onClick={() => setFilter('ambiguous')}
            className={`px-3 py-1.5 text-xs font-black rounded-xl transition-all ${
              filter === 'ambiguous' ? 'bg-[#5D0D18] text-[#FFF9EB] shadow-md' : 'text-[#5D0D18] hover:bg-[#FFF9EB]'
            }`}
          >
            Ambiguous ({clauses.filter(c => c.ambiguityFlag).length})
          </button>
          <button
            onClick={() => setFilter('confirmed')}
            className={`px-3 py-1.5 text-xs font-black rounded-xl transition-all ${
              filter === 'confirmed' ? 'bg-[#5D0D18] text-[#FFF9EB] shadow-md' : 'text-[#5D0D18] hover:bg-[#FFF9EB]'
            }`}
          >
            Confirmed ({clauses.filter(c => c.status === 'confirmed').length})
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="p-4 bg-[#5D0D18] text-[#FFF9EB] rounded-2xl font-bold text-xs flex items-center justify-between shadow-md">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-[#FFF9EB]" />
            {actionMessage}
          </span>
        </div>
      )}

      {/* Cards Grid */}
      {loading ? (
        <div className="text-center py-12 text-[#5D0D18] font-bold">Loading extracted clauses...</div>
      ) : filteredClauses.length === 0 ? (
        <div className="text-center py-12 bg-[#FFFDF7] rounded-3xl border border-[#9FB2AC]/40 text-[#5D0D18]/70 font-bold">
          No clauses match the selected filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredClauses.map((clause) => {
            const isConfirmed = clause.status === 'confirmed';
            const isRejected = clause.status === 'rejected';
            const isPending = clause.status === 'pending_review';

            return (
              <div
                key={clause.id}
                className={`p-6 rounded-3xl border transition-all ${
                  isConfirmed
                    ? 'bg-[#FFFDF7] border-[#9FB2AC]/60 shadow-md'
                    : isRejected
                    ? 'bg-[#FFFDF7]/50 border-[#9FB2AC]/30 opacity-60'
                    : 'bg-[#FFFDF7] border-2 border-[#5D0D18] shadow-lg ring-1 ring-[#5D0D18]/20'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black px-2.5 py-0.5 bg-[#5D0D18] text-[#FFF9EB] rounded-lg">
                        Page {clause.sourcePage}
                      </span>
                      <span className="text-xs font-extrabold text-[#5D0D18]">
                        {clause.category}
                      </span>
                    </div>
                    <h3 className="text-lg font-black text-[#5D0D18] mt-1.5 flex items-center gap-2">
                      {clause.category} Rule
                      {isConfirmed && <CheckCircle2 className="w-4 h-4 text-[#5D0D18]" />}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Confidence Score Badge */}
                    <span className="text-xs font-black px-3 py-1 rounded-full bg-[#FFF9EB] text-[#5D0D18] border border-[#5D0D18]/30">
                      {(clause.confidenceScore * 100).toFixed(0)}% Confidence
                    </span>

                    {/* Ambiguity Flag */}
                    {clause.ambiguityFlag && (
                      <span className="text-xs font-black px-3 py-1 bg-[#5D0D18] text-[#FFF9EB] rounded-full flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#FFF9EB]" />
                        Ambiguous Text
                      </span>
                    )}
                  </div>
                </div>

                {/* Raw Legal Excerpt */}
                <div className="mt-4 p-3.5 bg-[#FFF9EB] rounded-2xl border border-[#9FB2AC]/40 text-[#2B0509] font-mono text-xs leading-relaxed">
                  <div className="text-[#5D0D18] text-[10px] uppercase font-sans font-black tracking-wider mb-1 flex items-center gap-1">
                    <FileText className="w-3 h-3 text-[#5D0D18]" /> Raw Contract Excerpt (Source Page {clause.sourcePage})
                  </div>
                  "{clause.rawClauseText || clause.rawText}"
                </div>

                {/* Parsed JSON Condition */}
                <div className="mt-3 p-3.5 bg-[#320409] rounded-2xl border border-[#7A1422] text-xs">
                  <div className="text-[#9FB2AC] font-bold text-[10px] uppercase tracking-wider mb-1 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-[#9FB2AC]" /> Machine-Enforceable Rule Logic
                  </div>
                  <pre className="text-[#FFF9EB] font-mono text-xs overflow-x-auto">
                    {clause.parsedCondition || clause.ruleJson}
                  </pre>
                </div>

                {/* Footer Controls */}
                <div className="mt-5 pt-3.5 border-t border-[#9FB2AC]/30 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        isConfirmed ? 'bg-[#5D0D18]' : isRejected ? 'bg-slate-400' : 'bg-amber-500 animate-pulse'
                      }`}
                    />
                    <span className="text-xs text-[#5D0D18] font-bold uppercase tracking-wider">
                      Status: <span className="text-[#2B0509] font-black">{clause.status.replace('_', ' ')}</span>
                    </span>
                  </div>

                  {isPending && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleReject(clause.id)}
                        className="px-3.5 py-1.5 text-xs font-extrabold text-[#5D0D18] bg-[#FFF9EB] hover:bg-[#FFFDF7] border border-[#5D0D18]/40 rounded-xl transition-all"
                      >
                        <XCircle className="w-3.5 h-3.5 inline mr-1" /> Reject
                      </button>
                      <button
                        onClick={() => handleConfirm(clause.id)}
                        className="px-4 py-1.5 text-xs font-black text-[#FFF9EB] bg-[#5D0D18] hover:bg-[#7A1422] rounded-xl transition-all shadow-md"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 inline mr-1" /> Confirm &amp; Activate
                      </button>
                    </div>
                  )}

                  {isConfirmed && (
                    <span className="text-xs text-[#5D0D18] flex items-center gap-1 font-black">
                      <CheckCircle2 className="w-4 h-4 text-[#5D0D18]" /> Active in Compliance Engine
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

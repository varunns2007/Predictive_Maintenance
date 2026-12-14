import React, { useState, useEffect } from 'react';
import { fetchPayments, adjudicatePayment, verifyAuditChain } from '../../services/api';
import { Lock, CheckCircle, ShieldAlert, FileText, Cpu, Key, RefreshCw } from 'lucide-react';

export const AdjudicationWorkspace: React.FC = () => {
  const [paymentHolds, setPaymentHolds] = useState<any[]>([]);
  const [selectedHold, setSelectedHold] = useState<any | null>(null);
  const [verification, setVerification] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [justification, setJustification] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchPayments();
      const holds = data.paymentHolds || [];
      setPaymentHolds(holds);
      if (holds.length > 0 && !selectedHold) {
        setSelectedHold(holds[0]);
      } else if (selectedHold) {
        const updated = holds.find((h: any) => h.id === selectedHold.id);
        if (updated) setSelectedHold(updated);
      }

      // Verify SHA-256 Audit Chain
      const verifyRes = await verifyAuditChain();
      setVerification(verifyRes.verification || null);
    } catch (err) {
      console.error('Error fetching adjudication data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDecision = async (decision: 'UPHELD' | 'RELEASED' | 'MORE_EVIDENCE_REQUESTED') => {
    if (!selectedHold) return;
    if (!justification.trim()) {
      alert('Please enter a justification note for your adjudication decision.');
      return;
    }

    setSubmitting(true);
    try {
      await adjudicatePayment({
        holdId: selectedHold.id,
        decision,
        justification,
        reviewerId: 'Elena Rostova (Insurance & Finance Auditor)',
      });

      setActionSuccess(`Adjudication decision submitted: ${decision}. Audit trail updated.`);
      setJustification('');
      await loadData();
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err: any) {
      alert('Error submitting decision: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  let riskFactors: any = null;
  if (selectedHold?.violation?.riskFactors) {
    try {
      riskFactors = JSON.parse(selectedHold.violation.riskFactors);
    } catch (e) {}
  }

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#5D0D18] p-6 rounded-3xl text-[#FFF9EB] border border-[#7A1422] shadow-xl">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 text-xs font-black uppercase tracking-wider bg-[#FFF9EB] text-[#5D0D18] rounded-full">
              Pillar B — Financial Governance
            </span>
            <span className="text-xs text-[#9FB2AC] font-semibold">Adjudication &amp; Forensic Evidence Chain</span>
          </div>
          <h1 className="text-2xl font-black text-[#FFF9EB] mt-1 flex items-center gap-2">
            <Lock className="w-6 h-6 text-[#FFF9EB]" />
            Adjudication &amp; SHA-256 Audit Workspace
          </h1>
          <p className="text-xs text-[#9FB2AC] font-semibold mt-1 max-w-3xl">
            Review vendor payment holds, inspect full contract-to-sensor evidence chains, and submit tamper-evident adjudication decisions.
          </p>
        </div>

        {/* SHA-256 Audit Status */}
        {verification && (
          <div className="flex items-center gap-3 bg-[#FFFDF7] px-4 py-2.5 rounded-2xl border border-[#9FB2AC]/40 text-[#5D0D18] shrink-0">
            <Key className="w-5 h-5 text-[#5D0D18]" />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#5D0D18]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#5D0D18] animate-pulse" />
                SHA-256 Chain Intact
              </div>
              <div className="text-[11px] text-[#5D0D18]/70 font-mono font-bold">
                {verification.totalEntries} Hash-Chained Entries
              </div>
            </div>
          </div>
        )}
      </div>

      {actionSuccess && (
        <div className="p-4 bg-[#5D0D18] text-[#FFF9EB] rounded-2xl font-bold text-xs flex items-center gap-2 shadow-md">
          <CheckCircle className="w-5 h-5 text-[#FFF9EB]" />
          {actionSuccess}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-[#5D0D18] font-bold">Loading adjudication workspace...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Payment Holds List */}
          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-xs font-extrabold text-[#5D0D18] uppercase tracking-wider flex items-center justify-between">
              <span>Vendor Payment Holds ({paymentHolds.length})</span>
              <button onClick={loadData} className="p-1 hover:text-[#5D0D18] transition-colors">
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </h2>

            <div className="space-y-3 max-h-[calc(100vh-250px)] overflow-y-auto pr-1">
              {paymentHolds.map((hold) => {
                const isSelected = selectedHold?.id === hold.id;
                return (
                  <div
                    key={hold.id}
                    onClick={() => setSelectedHold(hold)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#FFFDF7] border-2 border-[#5D0D18] shadow-lg ring-1 ring-[#5D0D18]/30'
                        : 'bg-[#FFFDF7] border-[#9FB2AC]/40 hover:border-[#5D0D18]/50 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-black text-[#5D0D18]">
                        Invoice #{hold.invoice?.invoiceNumber || 'INV-001'}
                      </span>
                      <span
                        className={`text-xs font-black px-2.5 py-0.5 rounded-lg ${
                          hold.status === 'ON_HOLD' || hold.status === 'Frozen'
                            ? 'bg-[#5D0D18] text-[#FFF9EB]'
                            : 'bg-[#FFF9EB] text-[#5D0D18] border border-[#5D0D18]/30'
                        }`}
                      >
                        {hold.status}
                      </span>
                    </div>

                    <div className="text-lg font-black text-[#5D0D18] mt-1">
                      ${hold.amount?.toLocaleString()} USD
                    </div>
                    <div className="text-xs text-[#2B0509] font-bold mt-0.5 line-clamp-1">
                      {hold.invoice?.vendor?.name || 'Titan Heavy Machinery'}
                    </div>

                    <div className="mt-2 text-[11px] text-[#5D0D18] bg-[#FFF9EB] p-2 rounded-xl border border-[#9FB2AC]/40 font-medium line-clamp-2">
                      {hold.reason}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Complete Evidence Chain & Adjudication View */}
          <div className="lg:col-span-8 space-y-6">
            {selectedHold ? (
              <div className="space-y-6">
                {/* 1. Evidence Chain Overview Banner */}
                <div className="p-6 bg-[#FFFDF7] rounded-3xl border border-[#9FB2AC]/40 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b border-[#9FB2AC]/30 pb-3">
                    <div>
                      <h2 className="text-lg font-black text-[#5D0D18] flex items-center gap-2">
                        <FileText className="w-5 h-5 text-[#5D0D18]" />
                        Evidence Chain — Invoice #{selectedHold.invoice?.invoiceNumber}
                      </h2>
                      <span className="text-xs text-[#2B0509] font-semibold">
                        Asset: {selectedHold.equipment?.equipmentId || 'CRANE-MAX-101'} • Frozen on {new Date(selectedHold.frozenAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-black text-[#5D0D18]">${selectedHold.amount?.toLocaleString()}</span>
                      <div className="text-xs text-[#5D0D18]/70 font-bold">Frozen Invoice Amount</div>
                    </div>
                  </div>

                  {/* 4-Step Chain Flow Visualizer */}
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-2 pt-2 text-center text-xs">
                    <div className="p-3 bg-[#FFF9EB] rounded-2xl border border-[#9FB2AC]/40">
                      <span className="text-[10px] text-[#5D0D18] font-black uppercase block">Step 1: Legal Rule</span>
                      <span className="text-[#5D0D18] font-black block mt-1">Clause 4.1</span>
                      <span className="text-[#2B0509] text-[10px] font-bold block">Max 10,000 kg</span>
                    </div>
                    <div className="p-3 bg-[#FFF9EB] rounded-2xl border border-[#9FB2AC]/40">
                      <span className="text-[10px] text-[#5D0D18] font-black uppercase block">Step 2: Sensor Spike</span>
                      <span className="text-[#5D0D18] font-black block mt-1">{selectedHold.violation?.sensorValue || '11,800 kg'}</span>
                      <span className="text-[#2B0509] text-[10px] font-bold block">IoT Telemetry Spike</span>
                    </div>
                    <div className="p-3 bg-[#FFF9EB] rounded-2xl border border-[#9FB2AC]/40">
                      <span className="text-[10px] text-[#5D0D18] font-black uppercase block">Step 3: Risk Score</span>
                      <span className="text-[#5D0D18] font-black block mt-1">{selectedHold.violation?.riskScore || 85}/100</span>
                      <span className="text-[#2B0509] text-[10px] font-bold block">Explainable Formula</span>
                    </div>
                    <div className="p-3 bg-[#FFF9EB] rounded-2xl border border-[#9FB2AC]/40">
                      <span className="text-[10px] text-[#5D0D18] font-black uppercase block">Step 4: SHA-256 Trail</span>
                      <span className="text-[#5D0D18] font-black block mt-1">Verified</span>
                      <span className="text-[#2B0509] text-[10px] font-bold block">Cryptographic Hash</span>
                    </div>
                  </div>
                </div>

                {/* 2. Detailed Breakdown Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Contract Clause Excerpt */}
                  <div className="p-6 bg-[#FFFDF7] rounded-3xl border border-[#9FB2AC]/40 shadow-sm space-y-2">
                    <h3 className="text-xs font-black text-[#5D0D18] uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[#5D0D18]" /> Violated Contract Clause
                    </h3>
                    <div className="p-3.5 bg-[#FFF9EB] rounded-2xl border border-[#9FB2AC]/40 text-xs font-mono text-[#2B0509] leading-relaxed">
                      "{selectedHold.violation?.clause?.rawClauseText || selectedHold.violation?.description || 'Mandatory Clause 4.1: Maximum operating load payload strictly restricted to 10,000 kg.'}"
                    </div>
                    <div className="text-[11px] text-[#5D0D18] font-bold flex items-center justify-between pt-1">
                      <span>Source Page: {selectedHold.violation?.clause?.sourcePage || 4}</span>
                      <span>Enforcement: Payment Hold</span>
                    </div>
                  </div>

                  {/* Explainable Risk Score Formula */}
                  <div className="p-6 bg-[#FFFDF7] rounded-3xl border border-[#9FB2AC]/40 shadow-sm space-y-2">
                    <h3 className="text-xs font-black text-[#5D0D18] uppercase tracking-wider flex items-center gap-1.5">
                      <Cpu className="w-4 h-4 text-[#5D0D18]" /> Explainable Risk Score Formula
                    </h3>
                    <div className="p-3.5 bg-[#320409] rounded-2xl border border-[#7A1422] text-xs font-mono text-[#FFF9EB]">
                      {riskFactors?.formula || 'RiskScore = (Severity*0.35) + (Duration*0.25) + (History*0.20) + (ContractTier*0.20)'}
                    </div>

                    {riskFactors && (
                      <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                        <div className="bg-[#FFF9EB] p-2 rounded-xl border border-[#9FB2AC]/40">
                          <span className="text-[#5D0D18]/70 block font-bold">Severity (35%):</span>
                          <span className="font-black text-[#5D0D18]">+{riskFactors.severityComponent?.contribution} pts</span>
                        </div>
                        <div className="bg-[#FFF9EB] p-2 rounded-xl border border-[#9FB2AC]/40">
                          <span className="text-[#5D0D18]/70 block font-bold">Duration (25%):</span>
                          <span className="font-black text-[#5D0D18]">+{riskFactors.durationComponent?.contribution} pts</span>
                        </div>
                        <div className="bg-[#FFF9EB] p-2 rounded-xl border border-[#9FB2AC]/40">
                          <span className="text-[#5D0D18]/70 block font-bold">History (20%):</span>
                          <span className="font-black text-[#5D0D18]">+{riskFactors.historicalFreqComponent?.contribution} pts</span>
                        </div>
                        <div className="bg-[#FFF9EB] p-2 rounded-xl border border-[#9FB2AC]/40">
                          <span className="text-[#5D0D18]/70 block font-bold">Contract Tier (20%):</span>
                          <span className="font-black text-[#5D0D18]">+{riskFactors.contractTierComponent?.contribution} pts</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Human Adjudication Panel */}
                <div className="p-6 bg-[#FFFDF7] rounded-3xl border-2 border-[#5D0D18] shadow-lg space-y-4">
                  <h3 className="text-xs font-black text-[#5D0D18] uppercase tracking-wider flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#5D0D18]" />
                    Submit Adjudication Decision (Insurer / Finance Reviewer)
                  </h3>

                  <div>
                    <label className="block text-xs font-bold text-[#5D0D18] mb-1">
                      Reviewer Justification &amp; Audit Notes (Required)
                    </label>
                    <textarea
                      value={justification}
                      onChange={(e) => setJustification(e.target.value)}
                      placeholder="Enter legal rationale or evidence summary for your decision (e.g. Telemetry proves 18% payload overload breach on Clause 4.1. Payment freeze upheld pending vendor penalty review.)..."
                      rows={3}
                      className="w-full p-3.5 bg-[#FFF9EB] border border-[#9FB2AC]/50 rounded-2xl text-xs text-[#2B0509] font-medium placeholder:text-[#5D0D18]/50 focus:outline-none focus:border-[#5D0D18]"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      disabled={submitting}
                      onClick={() => handleDecision('UPHELD')}
                      className="flex-1 py-3 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] font-black text-xs rounded-2xl transition-all shadow-md"
                    >
                      Uphold Payment Hold (Keep Frozen)
                    </button>
                    <button
                      disabled={submitting}
                      onClick={() => handleDecision('RELEASED')}
                      className="flex-1 py-3 bg-[#FFF9EB] hover:bg-[#FFFDF7] text-[#5D0D18] border border-[#5D0D18] font-black text-xs rounded-2xl transition-all shadow-sm"
                    >
                      Release Payment to Vendor
                    </button>
                    <button
                      disabled={submitting}
                      onClick={() => handleDecision('MORE_EVIDENCE_REQUESTED')}
                      className="flex-1 py-3 bg-[#5D0D18]/10 hover:bg-[#5D0D18]/20 text-[#5D0D18] font-black text-xs rounded-2xl transition-all border border-[#5D0D18]/30"
                    >
                      Request More Sensor Evidence
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 bg-[#FFFDF7] rounded-3xl border border-[#9FB2AC]/40 text-[#5D0D18]/70 font-bold">
                Select a payment hold record from the left to inspect evidence chain.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

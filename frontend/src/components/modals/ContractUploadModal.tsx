import React, { useState } from 'react';
import { uploadContract } from '../../services/api';
import { UploadCloud, X, CheckCircle2 } from 'lucide-react';

interface ContractUploadModalProps {
  onClose: () => void;
  onSuccess?: () => void;
}

export const ContractUploadModal: React.FC<ContractUploadModalProps> = ({ onClose, onSuccess }) => {
  const [equipmentId, setEquipmentId] = useState('EQ-101');
  const [docType, setDocType] = useState<'Contract' | 'InsurancePolicy'>('Contract');
  const [title, setTitle] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [simulatedText, setSimulatedText] = useState(
    'Equipment Operational Contract Clause: Maximum load capacity restricted to 10,000 kg. Cold chain container temperature must be maintained strictly between 2°C and 8°C. Refrigeration compressor must remain continuously ON. Maximum structural vibration 4.5 mm/s. Severe breaches freeze vendor payment.'
  );
  const [loading, setLoading] = useState(false);
  const [extractedResult, setExtractedResult] = useState<any>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('equipmentId', equipmentId);
      formData.append('docType', docType);
      formData.append('title', title || 'Lease Agreement');
      formData.append('vendorName', vendorName || 'Titan Heavy Industries');
      formData.append('simulatedText', simulatedText);

      const result = await uploadContract(formData);
      setExtractedResult(result.extractedClauses);
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden text-[#2B0509]">
        {/* Header */}
        <div className="p-4 border-b border-[#7A1422] flex items-center justify-between bg-[#5D0D18] text-[#FFF9EB]">
          <div className="flex items-center gap-2">
            <UploadCloud className="w-5 h-5 text-[#FFF9EB]" />
            <h2 className="text-sm font-black">AI Document Legal Clause Extraction Engine</h2>
          </div>
          <button onClick={onClose} className="text-[#FFF9EB] hover:opacity-80 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        {!extractedResult ? (
          <form onSubmit={handleSubmit} className="p-5 space-y-4 bg-[#FFF9EB]">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] font-bold text-[#5D0D18] block mb-1">Target Asset ID</label>
                <input
                  type="text"
                  value={equipmentId}
                  onChange={(e) => setEquipmentId(e.target.value)}
                  placeholder="e.g. EQ-101"
                  className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#2B0509] font-medium focus:border-[#5D0D18] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#5D0D18] block mb-1">Document Type</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#5D0D18] font-bold focus:border-[#5D0D18] focus:outline-none"
                >
                  <option value="Contract">Equipment Contract PDF</option>
                  <option value="InsurancePolicy">Insurance Policy PDF</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#5D0D18] block mb-1">Document Title &amp; Vendor</label>
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Crane Master Operating Charter"
                  className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#2B0509] font-medium focus:border-[#5D0D18] focus:outline-none"
                />
                <input
                  type="text"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  placeholder="Vendor / Insurer Name"
                  className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#2B0509] font-medium focus:border-[#5D0D18] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#5D0D18] block mb-1">
                Contract PDF Text Content (AI Extraction Pipeline)
              </label>
              <textarea
                rows={4}
                value={simulatedText}
                onChange={(e) => setSimulatedText(e.target.value)}
                className="w-full px-3 py-2 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#2B0509] font-mono focus:border-[#5D0D18] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-[#FFFDF7] border border-[#9FB2AC]/50 text-[#5D0D18] font-bold rounded-xl text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] rounded-xl text-xs font-black shadow-md"
              >
                {loading ? 'AI Parsing Document...' : 'Parse Legal Clauses & Bind Rules'}
              </button>
            </div>
          </form>
        ) : (
          /* Extracted Clauses View */
          <div className="p-5 space-y-4 bg-[#FFF9EB]">
            <div className="flex items-center gap-2 text-[#5D0D18] text-xs font-black">
              <CheckCircle2 className="w-5 h-5 text-[#5D0D18]" />
              <span>AI Successfully Extracted {extractedResult.length} Machine-Readable JSON Clauses!</span>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto">
              {extractedResult.map((clause: any, i: number) => (
                <div key={i} className="p-3 bg-[#FFFDF7] rounded-xl border border-[#9FB2AC]/40 text-xs space-y-1 shadow-xs">
                  <div className="font-bold text-[#5D0D18] flex items-center justify-between">
                    <span>{clause.category} Clause</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[#5D0D18] text-[#FFF9EB] font-mono font-bold">
                      AUTO-BOUND
                    </span>
                  </div>
                  <div className="text-[#2B0509] text-[11px] font-medium">{clause.rawText}</div>
                  <pre className="p-2 bg-[#FFF9EB] rounded-lg text-[10px] font-mono text-[#5D0D18] font-bold border border-[#9FB2AC]/30 overflow-x-auto">
                    {clause.ruleJson}
                  </pre>
                </div>
              ))}
            </div>

            <button
              onClick={onClose}
              className="w-full py-2 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] font-black rounded-xl text-xs"
            >
              Done &amp; Close
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

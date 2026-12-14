import React, { useEffect, useState } from 'react';
import { fetchPayments, releasePayment } from '../../services/api';
import { Invoice, PaymentHold } from '../../types';
import { 
  DollarSign, 
  Lock, 
  Unlock
} from 'lucide-react';

export const FinanceDashboard: React.FC = () => {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [paymentHolds, setPaymentHolds] = useState<PaymentHold[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFinanceData = () => {
    fetchPayments()
      .then(data => {
        setInvoices(data.invoices || []);
        setPaymentHolds(data.paymentHolds || []);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadFinanceData();
  }, []);

  const handleRelease = async (holdId: string) => {
    try {
      await releasePayment({
        holdId,
        reviewer: 'Finance Manager (Approved Resolution)',
        notes: 'Compliance documentation verified and approved for payment release.',
      });
      loadFinanceData();
    } catch (err) {
      console.error(err);
    }
  };

  const totalFrozenAmount = paymentHolds
    .filter(h => h.status === 'Frozen')
    .reduce((acc, h) => acc + h.amount, 0);

  return (
    <div className="p-6 space-y-6 bg-[#FFF9EB] min-h-screen text-[#2B0509]">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#5D0D18] p-6 rounded-3xl text-[#FFF9EB] border border-[#7A1422] shadow-xl">
        <div>
          <h1 className="text-xl font-black text-[#FFF9EB] flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#FFF9EB]" />
            Automated Financial Governance &amp; Payment Freeze Workflows
          </h1>
          <p className="text-xs text-[#9FB2AC] mt-1 font-semibold">
            Contract-to-telemetry automated payment holds. High-severity violations trigger instant freeze from Pending &rarr; Under Review &rarr; Frozen.
          </p>
        </div>

        <div className="bg-[#FFF9EB] px-4 py-2 rounded-2xl border border-[#9FB2AC]/40 text-right shadow-md">
          <div className="text-[10px] text-[#5D0D18] uppercase font-mono font-black">Total Capital Frozen</div>
          <div className="text-xl font-black text-[#5D0D18] font-mono">
            ${totalFrozenAmount.toLocaleString()} USD
          </div>
        </div>
      </div>

      {/* Payment Holds Audit Grid */}
      <div className="bg-[#FFFDF7] rounded-2xl border border-[#9FB2AC]/40 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#9FB2AC]/30 flex items-center justify-between bg-[#FFF9EB]">
          <h2 className="text-sm font-extrabold text-[#5D0D18] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#5D0D18]" />
            Active Payment Holds &amp; Vendor Freeze Status
          </h2>
          <span className="text-xs text-[#5D0D18] font-mono font-bold">
            {paymentHolds.filter(h => h.status === 'Frozen').length} Payments Currently Frozen
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#2B0509]">
            <thead className="bg-[#5D0D18] text-[#FFF9EB] uppercase tracking-wider text-[10px] font-bold">
              <tr>
                <th className="p-3.5">Invoice #</th>
                <th className="p-3.5">Vendor</th>
                <th className="p-3.5">Equipment Asset</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Freeze Reason</th>
                <th className="p-3.5">Reviewer / Agent</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Governance Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#9FB2AC]/20">
              {loading ? (
                <tr><td colSpan={8} className="p-6 text-center text-[#5D0D18] font-bold">Loading financial holds...</td></tr>
              ) : paymentHolds.length === 0 ? (
                <tr><td colSpan={8} className="p-6 text-center text-[#5D0D18]/70 font-semibold">No active payment holds.</td></tr>
              ) : (
                paymentHolds.map((hold) => (
                  <tr key={hold.id} className="hover:bg-[#FFF9EB] transition-colors">
                    <td className="p-3.5 font-mono font-black text-[#5D0D18]">
                      {hold.invoice?.invoiceNumber || 'INV-2026'}
                    </td>
                    <td className="p-3.5 font-extrabold text-[#5D0D18]">
                      {hold.invoice?.vendor?.name || 'Vendor Co.'}
                    </td>
                    <td className="p-3.5 font-mono text-[#5D0D18] font-bold">
                      {hold.equipment?.equipmentId || 'EQ-101'}
                    </td>
                    <td className="p-3.5 font-mono font-black text-[#5D0D18]">
                      ${hold.amount.toLocaleString()}
                    </td>
                    <td className="p-3.5 text-[#5D0D18] font-medium max-w-xs truncate" title={hold.reason}>
                      {hold.reason}
                    </td>
                    <td className="p-3.5 text-[#5D0D18] text-[11px] font-semibold">
                      {hold.reviewer || 'Compliance Engine'}
                    </td>
                    <td className="p-3.5">
                      <span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-[#5D0D18] text-[#FFF9EB]">
                        {hold.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      {hold.status === 'Frozen' ? (
                        <button
                          onClick={() => handleRelease(hold.id)}
                          className="px-3 py-1 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] font-black rounded-xl text-[11px] shadow-sm transition-all flex items-center gap-1.5 ml-auto"
                        >
                          <Unlock className="w-3 h-3 text-[#FFF9EB]" /> Approve Release
                        </button>
                      ) : (
                        <span className="text-[#5D0D18] font-mono text-[10px] font-bold">RELEASED</span>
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

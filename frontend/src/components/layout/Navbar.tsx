import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { 
  Bell, 
  Search, 
  UserCheck, 
  ShieldCheck,
  ChevronDown,
  MessageSquare,
  Send,
  X,
  CheckCircle2,
  ExternalLink,
  Smartphone
} from 'lucide-react';
import { NotificationPanel } from './NotificationPanel';

export const Navbar: React.FC = () => {
  const { user, role, setRole } = useAuth();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('+919363638758');
  const [callmebotKey, setCallmebotKey] = useState('');
  const [testSent, setTestSent] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('http://localhost:5000/api/settings/whatsapp')
      .then(res => res.json())
      .then(data => {
        if (data.phoneNumber) setWhatsappPhone(data.phoneNumber);
        if (data.apiKey) setCallmebotKey(data.apiKey);
      })
      .catch(console.error);
  }, []);

  const handleSaveWhatsApp = async (sendTest: boolean = false) => {
    setSaving(true);
    try {
      await fetch('http://localhost:5000/api/settings/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: whatsappPhone, apiKey: callmebotKey, sendTest })
      });
      if (sendTest) {
        setTestSent(true);
        setTimeout(() => setTestSent(false), 5000);
      } else {
        setShowWhatsAppModal(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const sampleBreachMessage = `🚨 *CRANE COMPLIANCE BREACH ALERT* 🚨\n\n*Equipment ID:* CRANE-MAX-101 (Titan Heavy Duty Tower Crane #101)\n*Violation Type:* OVERLOAD BREACH\n*Severity:* CRITICAL\n*Measured Sensor Value:* 11,800 kg\n*Strictest Enforced Limit:* 10,000 kg (Rental Agreement Clause 4.1)\n*Operator:* Carlos Mendez\n*Governance Action:* Vendor Payment FROZEN Automatically\n*Timestamp:* ${new Date().toLocaleTimeString()}\n\n_AI-Powered Equipment Compliance & Risk Governance Platform_`;

  const directWhatsAppUrl = `https://wa.me/${whatsappPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(sampleBreachMessage)}`;
  const callMeBotActivationUrl = `https://wa.me/34644444542?text=I%20allow%20callmebot%20to%20send%20me%20messages`;

  const primaryRoles = [
    'Operations Supervisor',
    'Safety Officer',
    'Insurance Auditor',
    'Compliance Manager',
    'Finance Team',
    'Vendor',
    'System Administrator',
  ];

  return (
    <header className="h-16 bg-[#FFFDF7]/95 backdrop-blur-md border-b border-[#9FB2AC]/40 px-6 flex items-center justify-between sticky top-0 z-20 shadow-sm">
      {/* Search Input */}
      <div className="relative w-72">
        <Search className="w-4 h-4 text-[#5D0D18] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search equipment, contract rules..."
          className="w-full pl-10 pr-4 py-1.5 bg-[#FFF9EB] border border-[#9FB2AC]/50 rounded-xl text-xs text-[#2B0509] font-medium placeholder:text-[#5D0D18]/50 focus:outline-none focus:border-[#5D0D18]"
        />
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
        {/* WhatsApp Alert Config Button */}
        <button
          onClick={() => setShowWhatsAppModal(true)}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#5D0D18] text-[#FFF9EB] hover:bg-[#7A1422] text-xs font-black transition-all shadow-md"
        >
          <MessageSquare className="w-4 h-4 text-[#FFF9EB]" />
          <span className="hidden sm:inline">WhatsApp Alerts</span>
        </button>

        {/* Role Switcher Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowRoleDropdown(!showRoleDropdown)}
            className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-[#FFF9EB] border border-[#9FB2AC]/50 hover:border-[#5D0D18] text-xs font-bold text-[#2B0509] transition-all shadow-sm"
          >
            <ShieldCheck className="w-4 h-4 text-[#5D0D18]" />
            <div className="text-left">
              <div className="text-[10px] text-[#5D0D18]/70 leading-none">Viewing as</div>
              <div className="text-[#5D0D18] font-extrabold">{role}</div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-[#5D0D18] ml-1" />
          </button>

          {showRoleDropdown && (
            <div className="absolute right-0 mt-2 w-56 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-2xl shadow-2xl py-2 z-50">
              <div className="px-3 py-1.5 text-[10px] font-extrabold text-[#5D0D18] uppercase tracking-wider border-b border-[#9FB2AC]/30 mb-1">
                Switch Primary Role
              </div>
              {primaryRoles.map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setRole(r);
                    setShowRoleDropdown(false);
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-[#FFF9EB] transition-colors ${
                    role === r ? 'text-[#FFF9EB] font-bold bg-[#5D0D18]' : 'text-[#2B0509]'
                  }`}
                >
                  <span>{r}</span>
                  {role === r && <UserCheck className="w-3.5 h-3.5 text-[#FFF9EB]" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 text-[#5D0D18] hover:bg-[#FFF9EB] rounded-xl transition-colors"
          >
            <Bell className="w-4.5 h-4.5" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#5D0D18] animate-ping"></span>
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#5D0D18]"></span>
          </button>
          {showNotifications && (
            <NotificationPanel onClose={() => setShowNotifications(false)} />
          )}
        </div>

        {/* User Profile */}
        <div className="flex items-center gap-3 pl-3 border-l border-[#9FB2AC]/40">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#5D0D18] to-[#911B2B] text-[#FFF9EB] flex items-center justify-center font-extrabold text-xs shadow-md border border-[#FFF9EB]">
            V
          </div>
          <div className="hidden md:block text-left">
            <div className="text-xs font-black text-[#5D0D18]">{user?.name || 'Varun'}</div>
            <div className="text-[10px] text-[#5D0D18]/70 font-semibold">{user?.email || 'varun@enterprise.com'}</div>
          </div>
        </div>
      </div>

      {/* WhatsApp Modal Config - Streamlined so BOTH Option 1 and Option 2 fit on screen perfectly */}
      {showWhatsAppModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#FFFDF7] border-2 border-[#5D0D18] rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden text-[#2B0509]">
            {/* Header */}
            <div className="p-4 border-b border-[#7A1422] flex items-center justify-between bg-[#5D0D18] text-[#FFF9EB]">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-[#FFF9EB]" />
                <h2 className="text-sm font-black">WhatsApp Compliance Breach Dispatcher</h2>
              </div>
              <button onClick={() => setShowWhatsAppModal(false)} className="text-[#FFF9EB] p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 bg-[#FFF9EB]">
              
              {/* TOP BIG OPTION 1: 1-Click WhatsApp Direct Alert */}
              <div className="p-3.5 bg-[#FFFDF7] rounded-2xl border-2 border-[#5D0D18] space-y-2 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#5D0D18] flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-[#5D0D18]" />
                    OPTION 1: 1-Click WhatsApp Warning Message
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded bg-[#5D0D18] text-[#FFF9EB] font-mono font-bold">
                    INSTANT
                  </span>
                </div>
                <a
                  href={directWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-md transition-all"
                >
                  <MessageSquare className="w-4 h-4 text-[#FFF9EB]" /> Open Live Overload Warning in WhatsApp <ExternalLink className="w-3.5 h-3.5 text-[#FFF9EB]" />
                </a>
              </div>

              {/* BOTTOM OPTION 2: CallMeBot Free Background Push API */}
              <div className="p-3.5 bg-[#FFFDF7] rounded-2xl border border-[#9FB2AC]/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#5D0D18]">
                    OPTION 2: Automated Background Push (CallMeBot API)
                  </span>
                  <span className="text-[9px] text-[#5D0D18]/70 font-mono font-bold">FREE GATEWAY</span>
                </div>
                <p className="text-[11px] text-[#2B0509] font-medium leading-snug">
                  To receive background WhatsApp alerts automatically whenever a 5-second telemetry overload occurs:
                </p>

                <a
                  href={callMeBotActivationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 bg-[#FFF9EB] hover:bg-[#FFFDF7] text-[#5D0D18] border border-[#5D0D18] font-bold rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  Step 1: Click to Send Permission Message to CallMeBot <ExternalLink className="w-3.5 h-3.5 text-[#5D0D18]" />
                </a>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="text-[10px] font-bold text-[#5D0D18] block mb-1">Your WhatsApp Mobile Number</label>
                    <input
                      type="text"
                      value={whatsappPhone}
                      onChange={(e) => setWhatsappPhone(e.target.value)}
                      placeholder="e.g. +919363638758"
                      className="w-full px-3 py-1.5 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs font-mono text-[#5D0D18] font-black focus:border-[#5D0D18] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-[#5D0D18] block mb-1">CallMeBot API Key</label>
                    <input
                      type="text"
                      value={callmebotKey}
                      onChange={(e) => setCallmebotKey(e.target.value)}
                      placeholder="Key from WhatsApp reply"
                      className="w-full px-3 py-1.5 bg-[#FFFDF7] border border-[#9FB2AC]/50 rounded-xl text-xs font-mono text-[#5D0D18] font-black focus:border-[#5D0D18] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {testSent && (
                <div className="p-2.5 bg-[#5D0D18] text-[#FFF9EB] rounded-xl text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#FFF9EB]" />
                  <span>Test Gateway Dispatch Sent to {whatsappPhone}!</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => handleSaveWhatsApp(true)}
                  disabled={saving}
                  className="px-3.5 py-1.5 bg-[#FFFDF7] border border-[#5D0D18] text-[#5D0D18] font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                >
                  <Send className="w-3.5 h-3.5 text-[#5D0D18]" /> Test Server Gateway Dispatch
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveWhatsApp(false)}
                  disabled={saving}
                  className="px-4 py-1.5 bg-[#5D0D18] hover:bg-[#7A1422] text-[#FFF9EB] font-black rounded-xl text-xs shadow-md"
                >
                  Save Settings &amp; Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Sidebar } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { ExecutiveDashboard } from './components/dashboards/ExecutiveDashboard';
import { EquipmentDashboard } from './components/dashboards/EquipmentDashboard';
import { LiveMonitoringDashboard } from './components/dashboards/LiveMonitoringDashboard';
import { ComplianceDashboard } from './components/dashboards/ComplianceDashboard';
import { FinanceDashboard } from './components/dashboards/FinanceDashboard';
import { AuditorDashboard } from './components/dashboards/AuditorDashboard';
import { DigitalPassportView } from './components/dashboards/DigitalPassportView';
import { OperatorProfileDashboard } from './components/dashboards/OperatorProfileDashboard';
import { AgenticAIAssistant } from './components/ai/AgenticAIAssistant';
import { ContractUploadModal } from './components/modals/ContractUploadModal';
import { fetchViolations } from './services/api';

import { ClauseConfirmationView } from './components/dashboards/ClauseConfirmationView';
import { AdjudicationWorkspace } from './components/dashboards/AdjudicationWorkspace';
import { AuditChainInspector } from './components/dashboards/AuditChainInspector';

export const App: React.FC = () => {
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showAIDrawer, setShowAIDrawer] = useState(false);
  const [lastViolationId, setLastViolationId] = useState<string>('');

  // Request Native System Notification Permission for Automatic Limit Breach Alerts
  useEffect(() => {
    if ('Notification' in window && Notification.permission !== 'granted') {
      Notification.requestPermission();
    }

    // Auto-poll for live limit breaches every 5 seconds to trigger automatic alerts
    const interval = setInterval(async () => {
      try {
        const violations = await fetchViolations();
        if (violations && violations.length > 0) {
          const latest = violations[0];
          if (latest.id !== lastViolationId && ['High', 'Critical'].includes(latest.severity)) {
            setLastViolationId(latest.id);

            // Trigger System Notification
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification(`🚨 CLAUSEGUARD BREACH ALERT: ${latest.type}`, {
                body: `Asset CRANE-MAX-101: Measured ${latest.sensorValue} vs Strictest Limit ${latest.contractLimit}. Vendor Payment FROZEN.`,
                icon: '/favicon.svg'
              });
            }
          }
        }
      } catch (err) {
        console.error('Error polling limit breaches:', err);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [lastViolationId]);

  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <div className="flex min-h-screen bg-[#FFF9EB] text-[#2B0509]">
            {/* Sidebar */}
            <Sidebar
              onOpenUploadModal={() => setShowUploadModal(true)}
              onToggleAIDrawer={() => setShowAIDrawer(!showAIDrawer)}
            />

            {/* Main Content Body */}
            <div className="flex-1 flex flex-col min-w-0">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<ClauseConfirmationView />} />
                  <Route path="/clauses" element={<ClauseConfirmationView />} />
                  <Route path="/adjudication" element={<AdjudicationWorkspace />} />
                  <Route path="/audit-chain" element={<AuditChainInspector />} />
                  <Route path="/compliance" element={<ComplianceDashboard />} />
                  <Route path="/finance" element={<AdjudicationWorkspace />} />
                  <Route path="/equipment" element={<EquipmentDashboard />} />
                  <Route path="/passport" element={<DigitalPassportView />} />
                  <Route path="/operators" element={<OperatorProfileDashboard />} />
                  <Route path="/map" element={<LiveMonitoringDashboard />} />
                  <Route path="/auditor" element={<AuditChainInspector />} />
                </Routes>
              </main>
            </div>

            {/* Slide-over Agentic AI Assistant Drawer */}
            {showAIDrawer && (
              <AgenticAIAssistant onClose={() => setShowAIDrawer(false)} />
            )}

            {/* Document AI PDF Modal */}
            {showUploadModal && (
              <ContractUploadModal onClose={() => setShowUploadModal(false)} />
            )}
          </div>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;

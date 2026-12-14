import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Sidebar } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { EquipmentDashboard } from './components/dashboards/EquipmentDashboard';
import { LiveMonitoringDashboard } from './components/dashboards/LiveMonitoringDashboard';
import { ComplianceDashboard } from './components/dashboards/ComplianceDashboard';
import { AuditorDashboard } from './components/dashboards/AuditorDashboard';
import { DigitalPassportView } from './components/dashboards/DigitalPassportView';
import { OperatorProfileDashboard } from './components/dashboards/OperatorProfileDashboard';
import { AgenticAIAssistant } from './components/ai/AgenticAIAssistant';
import { ContractUploadModal } from './components/modals/ContractUploadModal';
import { fetchViolations } from './services/api';

import { ClauseConfirmationView } from './components/dashboards/ClauseConfirmationView';
import { AdjudicationWorkspace } from './components/dashboards/AdjudicationWorkspace';
import { AuditChainInspector } from './components/dashboards/AuditChainInspector';

import { FactoryOverviewView } from './components/twinsense/FactoryOverviewView';
import { LiveTwin3DView } from './components/twinsense/LiveTwin3DView';
import { PredictiveMaintenanceView } from './components/twinsense/PredictiveMaintenanceView';
import { ProductionIntelligenceView } from './components/twinsense/ProductionIntelligenceView';
import { WhatIfLabView } from './components/twinsense/WhatIfLabView';
import { RecommendationsView } from './components/twinsense/RecommendationsView';
import { OutcomeVerificationView } from './components/twinsense/OutcomeVerificationView';
import { LiveTelemetryView } from './components/twinsense/LiveTelemetryView';

export const App: React.FC = () => {
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showAIDrawer, setShowAIDrawer] = useState(false);
  const [lastViolationId, setLastViolationId] = useState<string>('');

  useEffect(() => {
    if ('Notification' in window && Notification.permission !== 'granted') {
      Notification.requestPermission();
    }

    const interval = setInterval(async () => {
      try {
        const violations = await fetchViolations();
        if (violations && violations.length > 0) {
          const latest = violations[0];
          if (latest.id !== lastViolationId && ['High', 'Critical'].includes(latest.severity)) {
            setLastViolationId(latest.id);
            if ('Notification' in window && Notification.permission === 'granted') {
              new Notification(`TWINSENSE GOVERNANCE ALERT: ${latest.type}`, {
                body: `Asset ${latest.equipment?.equipmentId || 'CRANE-MAX-101'}: ${latest.sensorValue} vs ${latest.contractLimit}`,
                icon: '/favicon.svg',
              });
            }
          }
        }
      } catch (err) {
        console.error('Error polling limit breaches:', err);
      }
    }, 8000);

    return () => clearInterval(interval);
  }, [lastViolationId]);

  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <div className="flex min-h-screen bg-[#FFF9EB] text-[#2B0509]">
            <Sidebar
              onOpenUploadModal={() => setShowUploadModal(true)}
              onToggleAIDrawer={() => setShowAIDrawer(!showAIDrawer)}
            />

            <div className="flex-1 flex flex-col min-w-0">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  {/* OPERATIONS (Default Factory Environment) */}
                  <Route path="/" element={<FactoryOverviewView />} />
                  <Route path="/twin-3d" element={<LiveTwin3DView />} />
                  <Route path="/equipment" element={<EquipmentDashboard />} />
                  <Route path="/telemetry" element={<LiveTelemetryView />} />
                  <Route path="/passport" element={<DigitalPassportView />} />

                  {/* INTELLIGENCE */}
                  <Route path="/predictive" element={<PredictiveMaintenanceView />} />
                  <Route path="/production" element={<ProductionIntelligenceView />} />
                  <Route path="/bottlenecks" element={<ProductionIntelligenceView />} />
                  <Route path="/what-if" element={<WhatIfLabView />} />
                  <Route path="/recommendations" element={<RecommendationsView />} />
                  <Route path="/verifications" element={<OutcomeVerificationView />} />

                  {/* GOVERNANCE (Retained CLAUSEGUARD Layer) */}
                  <Route path="/clauses" element={<ClauseConfirmationView />} />
                  <Route path="/compliance" element={<ComplianceDashboard />} />
                  <Route path="/adjudication" element={<AdjudicationWorkspace />} />
                  <Route path="/finance" element={<AdjudicationWorkspace />} />
                  <Route path="/audit-chain" element={<AuditChainInspector />} />
                  <Route path="/auditor" element={<AuditChainInspector />} />
                  <Route path="/operators" element={<OperatorProfileDashboard />} />
                  <Route path="/reports" element={<AuditorDashboard />} />
                  <Route path="/map" element={<LiveMonitoringDashboard />} />
                </Routes>
              </main>
            </div>

            {showAIDrawer && (
              <AgenticAIAssistant onClose={() => setShowAIDrawer(false)} />
            )}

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

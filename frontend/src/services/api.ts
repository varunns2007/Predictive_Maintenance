import axios from 'axios';

const API_BASE_URL = (import.meta as any).env?.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ==================== EXISTING CLAUSEGUARD GOVERNANCE APIS ====================

export const fetchEquipment = async (environment?: string) => {
  const res = await api.get('/equipment', { params: environment ? { environment } : undefined });
  return res.data;
};

export const fetchPassport = async (equipmentId: string = 'ASM-001') => {
  const res = await api.get(`/passport/${equipmentId}`);
  return res.data;
};

export const fetchOperators = async () => {
  const res = await api.get('/operators');
  return res.data;
};

export const fetchPredictiveAI = async (equipmentId: string = 'CRANE-MAX-101') => {
  const res = await api.get(`/predictive/${equipmentId}`);
  return res.data;
};

export const fetchTelemetry = async (params?: { limit?: number }) => {
  const res = await api.get('/telemetry', { params });
  return res.data;
};

export const fetchViolations = async () => {
  const res = await api.get('/violations');
  return res.data;
};

export const fetchPayments = async () => {
  const res = await api.get('/payments');
  return res.data;
};

export const releasePayment = async (payload: { holdId: string; reviewer?: string; notes?: string }) => {
  const res = await api.post('/payments/release', payload);
  return res.data;
};

export const fetchAuditLogs = async () => {
  const res = await api.get('/audit-logs');
  return res.data;
};

export const uploadContract = async (formData: FormData) => {
  const res = await api.post('/contracts/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
};

export const askAgenticAI = async (prompt: string) => {
  const res = await api.post('/agentic-ai/query', { prompt });
  return res.data;
};

export const fetchClauses = async (status?: string) => {
  const res = await api.get('/clauses', { params: { status } });
  return res.data;
};

export const confirmClause = async (id: string, payload: { parsedCondition?: any; isStrict?: boolean; paymentHoldOnBreach?: boolean; reviewerName?: string }) => {
  const res = await api.post(`/clauses/${id}/confirm`, payload);
  return res.data;
};

export const rejectClause = async (id: string, payload: { reason?: string; reviewerName?: string }) => {
  const res = await api.post(`/clauses/${id}/reject`, payload);
  return res.data;
};

export const adjudicatePayment = async (payload: { holdId: string; decision: 'UPHELD' | 'RELEASED' | 'MORE_EVIDENCE_REQUESTED'; justification: string; reviewerId?: string }) => {
  const res = await api.post('/payments/adjudicate', payload);
  return res.data;
};

export const verifyAuditChain = async () => {
  const res = await api.get('/audit/verify');
  return res.data;
};

export const createAuditCheckpoint = async () => {
  const res = await api.post('/audit/checkpoint');
  return res.data;
};

export const sendTelemetryPayload = async (payload: any) => {
  const res = await api.post('/telemetry', payload);
  return res.data;
};

export const fetchReports = async () => {
  const res = await api.get('/reports');
  return res.data;
};

export const generateReport = async (payload: { title: string; type: string; generatedBy: string }) => {
  const res = await api.post('/reports/generate', payload);
  return res.data;
};

export const fetchNotifications = async () => {
  const res = await api.get('/notifications');
  return res.data;
};

// ==================== TWINSENSE INDUSTRIAL DIGITAL TWIN APIS ====================

export const fetchEnvironments = async () => {
  const res = await api.get('/environments');
  return res.data;
};

export const fetchFactories = async () => {
  const res = await api.get('/factories');
  return res.data;
};

export const fetchEquipmentRegistry = async (environment?: string) => {
  const res = await api.get('/equipment/registry', { params: environment ? { environment } : undefined });
  return res.data;
};

export const fetchDigitalTwins = async (environment?: string) => {
  const res = await api.get('/digital-twins', { params: environment ? { environment } : undefined });
  return res.data;
};

export const fetchSimulatorStatus = async () => {
  const res = await api.get('/simulator/status');
  return res.data;
};

export const controlSimulatorApi = async (payload: { action: 'start' | 'pause' | 'reset' | 'step'; seed?: number; speedMultiplier?: number }) => {
  const res = await api.post('/simulator/control', payload);
  return res.data;
};

export const injectSimulatorFault = async (payload: { equipmentId: string; faultType: string; degradationRate?: number }) => {
  const res = await api.post('/simulator/inject-fault', payload);
  return res.data;
};

export const clearSimulatorFault = async (payload: { equipmentId: string; mode?: string }) => {
  const res = await api.post('/simulator/clear-fault', payload);
  return res.data;
};

export const ingestTelemetryApi = async (payload: any) => {
  const res = await api.post('/telemetry/ingest', payload);
  return res.data;
};

export const fetchMqttStatus = async () => {
  const res = await api.get('/iot/mqtt/status');
  return res.data;
};

export const fetchMlHealth = async () => {
  const res = await api.get('/ml/health');
  return res.data;
};

export const fetchMlModels = async () => {
  const res = await api.get('/ml/models');
  return res.data;
};

export const runMlPrediction = async (equipmentId: string) => {
  const res = await api.post(`/ml/predict/${equipmentId}`);
  return res.data;
};

export const fetchPredictionHistory = async (equipmentId: string) => {
  const res = await api.get(`/ml/predictions/${equipmentId}`);
  return res.data;
};

export const fetchProductionAnalysis = async (persist = true) => {
  const res = await api.get('/production/analysis', { params: { persist: persist ? 'true' : 'false' } });
  return res.data;
};

export const runWhatIfSimulationApi = async (payload: {
  targetEquipmentId: string;
  horizonHours?: number;
  replications?: number;
  seed?: number;
  weights?: { production: number; riskReduction: number; costEfficiency: number; downtimeReduction: number };
}) => {
  const res = await api.post('/simulations/what-if', payload);
  return res.data;
};

export const fetchSimulations = async () => {
  const res = await api.get('/simulations');
  return res.data;
};

export const fetchRecommendations = async () => {
  const res = await api.get('/recommendations');
  return res.data;
};

export const approveRecommendationApi = async (id: string, reviewer?: string) => {
  const res = await api.post(`/recommendations/${id}/approve`, { reviewer });
  return res.data;
};

export const rejectRecommendationApi = async (id: string, reviewer?: string) => {
  const res = await api.post(`/recommendations/${id}/reject`, { reviewer });
  return res.data;
};

export const executeSimulatedRecommendationApi = async (id: string, executor?: string) => {
  const res = await api.post(`/recommendations/${id}/execute-simulated`, { executor });
  return res.data;
};

export const fetchOutcomeVerifications = async () => {
  const res = await api.get('/verifications');
  return res.data;
};

export const evaluateOutcomeVerificationApi = async (id: string, evaluator?: string) => {
  const res = await api.post(`/verifications/${id}/evaluate`, { evaluator });
  return res.data;
};

import axios from 'axios';

const API_BASE_URL = 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const fetchEquipment = async () => {
  const res = await api.get('/equipment');
  return res.data;
};

export const fetchPassport = async (equipmentId: string = 'CRANE-MAX-101') => {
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


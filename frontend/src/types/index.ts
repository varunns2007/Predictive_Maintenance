export interface Role {
  id: string;
  name: string;
  description?: string;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  avatar?: string;
}

export interface Operator {
  id: string;
  name: string;
  badgeId: string;
  certification: string;
  licenseNumber?: string;
  safetyRating: number;
  hoursWorked: number;
  overloadCount: number;
  alarmIgnoreCount: number;
  fatigueIndex: number;
  riskScore: number;
  complianceScore: number;
}

export interface Equipment {
  id: string;
  equipmentId: string;
  name: string;
  type: string;
  industry: string;
  status: 'Operational' | 'Warning' | 'Critical' | 'Maintenance' | 'Shutdown';
  manufactureYear: number;
  manufacturer: string;
  model: string;
  boomLength: number;
  workingRadius: number;
  maxLoadLimit: number;
  loadChartJson?: string;
  passportId?: string;
  certificatesJson?: string;
  lat: number;
  lng: number;
  currentRisk: number;
  complianceScore: number;
  riskCategory: 'Safe' | 'Low' | 'Medium' | 'High' | 'Critical';
  vendor?: { name: string; contactEmail: string };
  operator?: Operator;
  location?: { name: string; address: string };
  telemetries?: Telemetry[];
  extractedClauses?: ExtractedClause[];
  manufacturerRules?: any[];
  governmentRules?: any[];
}

export interface Telemetry {
  id: string;
  equipmentId: string;
  operatorId?: string;
  timestamp: string;
  lat: number;
  lng: number;
  weight?: number;
  boomAngle?: number;
  workingRadius?: number;
  hookHeight?: number;
  hydraulicPressure?: number;
  motorTemperature?: number;
  temperature?: number;
  vibration?: number;
  battery?: number;
  engineHours?: number;
  fuelLevel?: number;
  windSpeed?: number;
  outriggerStatus?: string;
  brakeStatus?: string;
  wireRopeTension?: number;
  swingAngle?: number;
  alarmStatus?: string;
  emergencyStopStatus?: string;
  sensorHealth?: number;
  equipment?: Equipment;
  operator?: Operator;
}

export interface Violation {
  id: string;
  equipmentId: string;
  equipment?: Equipment;
  operator?: Operator;
  type: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  description: string;
  sensorValue: string;
  contractLimit: string;
  strictestSource: string;
  timestamp: string;
}

export interface PredictiveAI {
  id: string;
  equipmentId: string;
  overloadProbabilityPct: number;
  overloadWindowMins: number;
  hydraulicFailureDays: number;
  maintenanceRiskPct: number;
  predictionSummary: string;
  timestamp: string;
}

export interface TamperingLog {
  id: string;
  equipmentId: string;
  anomalyType: string;
  severity: string;
  details: string;
  timestamp: string;
}

export interface ExtractedClause {
  id: string;
  category: string;
  ruleJson: string;
  rawText: string;
  isStrict: boolean;
  paymentHoldOnBreach: boolean;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  amount: number;
  status: string;
  issueDate: string;
  dueDate: string;
  vendor?: { name: string };
}

export interface PaymentHold {
  id: string;
  invoiceId: string;
  equipmentId: string;
  status: 'Frozen' | 'Under Review' | 'Released' | 'Rejected';
  reason: string;
  amount: number;
  frozenAt: string;
  releasedAt?: string;
  reviewer?: string;
  invoice?: Invoice;
  equipment?: Equipment;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  action: string;
  ruleViolated?: string;
  sensorValue?: string;
  operator?: string;
  location?: string;
  riskScore?: number;
  equipment?: Equipment;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'danger' | 'warning' | 'info';
  createdAt: string;
}

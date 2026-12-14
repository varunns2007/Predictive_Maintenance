import prisma from '../db/client';

const INTELLIGENCE_URL = process.env.INTELLIGENCE_SERVICE_URL || 'http://127.0.0.1:8000';
const DEFAULT_TIMEOUT_MS = 6000;

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.detail || data?.error || `Intelligence service HTTP ${res.status}`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkIntelligenceHealth() {
  try {
    const data = await fetchWithTimeout(`${INTELLIGENCE_URL}/health`, {}, 2500);
    return { available: true, ...data };
  } catch (err: any) {
    return {
      available: false,
      status: 'UNAVAILABLE',
      reason: err?.name === 'AbortError' ? 'Intelligence service timed out' : (err?.message || 'Intelligence service unreachable'),
    };
  }
}

export async function syncModelRegistryMetadata() {
  try {
    const registry = await fetchWithTimeout(`${INTELLIGENCE_URL}/models`, {}, 3000);
    for (const m of registry.models || []) {
      await prisma.modelMetadata.upsert({
        where: { modelName_version: { modelName: m.modelName, version: m.version } },
        update: {
          modelType: m.modelType,
          artifactPath: m.artifactPath,
          featureSchemaJson: JSON.stringify(m.featureSchema),
          metricsJson: JSON.stringify(m.metrics),
          supportedEquipmentTypesJson: JSON.stringify(m.supportedEquipmentTypes),
          datasetName: m.datasetName,
          isActive: true,
        },
        create: {
          modelName: m.modelName,
          modelType: m.modelType,
          version: m.version,
          artifactPath: m.artifactPath,
          featureSchemaJson: JSON.stringify(m.featureSchema),
          metricsJson: JSON.stringify(m.metrics),
          supportedEquipmentTypesJson: JSON.stringify(m.supportedEquipmentTypes),
          datasetName: m.datasetName,
          isActive: true,
        },
      });
    }
    return { synced: true, count: (registry.models || []).length, models: registry.models || [] };
  } catch (err: any) {
    return { synced: false, error: err?.message || 'Unable to reach intelligence service' };
  }
}

export async function callIntelligenceEndpoint<T = any>(path: string, payload: unknown, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const data = await fetchWithTimeout(
      `${INTELLIGENCE_URL}${path}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      timeoutMs
    );
    return { ok: true, data };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.name === 'AbortError' ? 'Intelligence service timeout' : (err?.message || 'Intelligence service unavailable'),
    };
  }
}

import { ingestTelemetry } from './telemetryIngestionService';

export interface MqttConnectionStatus {
  enabled: boolean;
  connected: boolean;
  brokerUrl: string;
  topic: string;
  messagesIngested: number;
  lastMessageAt: string | null;
  lastError: string | null;
}

const status: MqttConnectionStatus = {
  enabled: Boolean(process.env.MQTT_BROKER_URL),
  connected: false,
  brokerUrl: process.env.MQTT_BROKER_URL || 'mqtt://localhost:1883',
  topic: 'twinsense/+/telemetry',
  messagesIngested: 0,
  lastMessageAt: null,
  lastError: null,
};

let mqttClient: any = null;

export function getMqttStatus(): MqttConnectionStatus {
  return { ...status };
}

export function startMqttBridge() {
  const brokerUrl = process.env.MQTT_BROKER_URL;
  if (!brokerUrl) {
    status.enabled = false;
    status.lastError = 'MQTT_BROKER_URL not configured (running virtual/REST ingestion mode).';
    return;
  }

  status.enabled = true;
  status.brokerUrl = brokerUrl;

  try {
    // Dynamic require so test environments without a live broker remain clean
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mqtt = require('mqtt');
    mqttClient = mqtt.connect(brokerUrl, {
      reconnectPeriod: 5000,
      connectTimeout: 4000,
    });

    mqttClient.on('connect', () => {
      status.connected = true;
      status.lastError = null;
      mqttClient.subscribe(status.topic);
      console.log(`📡 MQTT bridge connected to ${brokerUrl}, subscribed to ${status.topic}`);
    });

    mqttClient.on('message', async (topic: string, messageBuffer: Buffer) => {
      try {
        const raw = JSON.parse(messageBuffer.toString('utf-8'));
        const topicParts = topic.split('/');
        const equipmentId = raw.equipmentId || topicParts[1];
        if (!equipmentId) return;

        await ingestTelemetry({
          ...raw,
          equipmentId,
          dataSource: 'PHYSICAL_MQTT',
          timestamp: raw.timestamp || new Date().toISOString(),
        });

        status.messagesIngested += 1;
        status.lastMessageAt = new Date().toISOString();
      } catch (err: any) {
        status.lastError = `MQTT payload ingestion error: ${err.message}`;
      }
    });

    mqttClient.on('error', (err: any) => {
      status.connected = false;
      status.lastError = err?.message || 'MQTT broker error';
    });

    mqttClient.on('close', () => {
      status.connected = false;
    });
  } catch (err: any) {
    status.connected = false;
    status.lastError = err?.message || 'Unable to initialize MQTT client';
  }
}

export function stopMqttBridge() {
  if (mqttClient) {
    try {
      mqttClient.end(true);
    } catch { /* ignore */ }
    mqttClient = null;
    status.connected = false;
  }
}

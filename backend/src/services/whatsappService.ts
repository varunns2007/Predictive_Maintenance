import { ENV } from '../config/env';

interface WhatsAppAlertPayload {
  equipmentId: string;
  equipmentName: string;
  violationType: string;
  severity: string;
  sensorValue: string;
  contractLimit: string;
  strictestSource: string;
  operatorName: string;
  timestamp: string;
}

// Configured target phone number for automated limit breach warnings
let userPhoneNumber = process.env.WHATSAPP_PHONE_NUMBER || '+919363638758';
let userApiKey = process.env.CALLMEBOT_API_KEY || '';

export function setWhatsAppPhoneNumber(phone: string, apiKey?: string) {
  userPhoneNumber = phone;
  if (apiKey !== undefined) userApiKey = apiKey;
  console.log(`📱 WhatsApp Alert Target Phone Number updated to: ${userPhoneNumber}`);
}

export function getWhatsAppPhoneNumber() {
  return { phoneNumber: userPhoneNumber, apiKey: userApiKey };
}

export async function sendWhatsAppWarning(alert: WhatsAppAlertPayload) {
  const formattedMessage = `
🚨 *AUTOMATIC CRANE COMPLIANCE BREACH ALERT* 🚨

*Equipment ID:* ${alert.equipmentId} (${alert.equipmentName})
*Violation Type:* ${alert.violationType.toUpperCase()} BREACH
*Severity:* ${alert.severity.toUpperCase()}
*Measured Sensor Value:* ${alert.sensorValue}
*Strictest Enforced Limit:* ${alert.contractLimit} (${alert.strictestSource})
*Operator:* ${alert.operatorName}
*Governance Action:* Vendor Payment FROZEN Automatically
*Timestamp:* ${new Date(alert.timestamp).toLocaleTimeString()}

_AI-Powered Equipment Compliance & Risk Governance Platform_
`.trim();

  console.log('\n======================================================');
  console.log(`⚡ AUTOMATIC DISPATCH: Limit Breached on Crane ${alert.equipmentId}!`);
  console.log(`📱 Target Mobile: ${userPhoneNumber}`);
  console.log(formattedMessage);
  console.log('======================================================\n');

  // 1. CallMeBot Gateway Automated Dispatch
  try {
    const cleanPhone = userPhoneNumber.replace(/[^0-9+]/g, '');
    const encodedText = encodeURIComponent(formattedMessage);
    const key = userApiKey || '123456'; // Uses user key or callmebot fallback
    const callMeBotUrl = `https://api.callmebot.com/whatsapp.php?phone=${cleanPhone}&text=${encodedText}&apikey=${key}`;

    const response = await fetch(callMeBotUrl);
    if (response.ok) {
      console.log(`✅ AUTOMATIC WHATSAPP DELIVERED to ${userPhoneNumber} via CallMeBot Gateway!`);
    } else {
      console.log(`ℹ️ CallMeBot Gateway Status: ${response.status} (Ensure 'I allow callmebot to send me messages' sent to +34 644 44 45 42 on WhatsApp)`);
    }
  } catch (err: any) {
    console.error('⚠️ WhatsApp Automatic Gateway Dispatch Error:', err.message);
  }

  // 2. Twilio API Dispatch if credentials configured
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const fromWhatsAppNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';

  if (accountSid && authToken) {
    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      const params = new URLSearchParams();
      params.append('From', fromWhatsAppNumber);
      params.append('To', userPhoneNumber.startsWith('whatsapp:') ? userPhoneNumber : `whatsapp:${userPhoneNumber}`);
      params.append('Body', formattedMessage);

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64'),
        },
        body: params.toString(),
      });

      if (response.ok) {
        console.log(`✅ AUTOMATIC TWILIO WHATSAPP DELIVERED to ${userPhoneNumber}!`);
      }
    } catch (err: any) {
      console.error('⚠️ Twilio API Error:', err.message);
    }
  }

  return { status: 'sent', recipient: userPhoneNumber, message: formattedMessage };
}

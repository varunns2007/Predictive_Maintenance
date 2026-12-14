import prisma from '../db/client';

export async function sendMultiChannelAlerts(equipment: any, violation: any) {
  const message = `${equipment.name} (${equipment.equipmentId}) breached policy rule: ${violation.description}`;
  const channels = ['SMS', 'EMAIL', 'WHATSAPP', 'DASHBOARD', 'PUSH'];

  for (const channel of channels) {
    await prisma.alert.create({
      data: {
        equipmentId: equipment.id,
        violationId: violation.id,
        escalationLevel: violation.severity === 'Critical' ? 'SAFETY_OFFICER' : 'SUPERVISOR',
        channel,
        message,
        recipient: channel === 'SMS' ? '+15550192834' : channel === 'EMAIL' ? 'safety-officer@enterprise.com' : 'Operations Supervisor',
        status: 'Sent',
      }
    });
  }

  // Add to system notifications table for real-time frontend notification center
  await prisma.notification.create({
    data: {
      title: `CRITICAL ALERT: ${violation.type} on ${equipment.equipmentId}`,
      message: violation.description,
      type: violation.severity === 'Critical' ? 'danger' : 'warning',
    }
  });
}

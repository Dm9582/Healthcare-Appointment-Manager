import nodemailer from 'nodemailer';
import { env } from '../config/env';
import { logger } from '../config/logger';

let transporter: nodemailer.Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.SMTP_HOST) {
    // stub transport - logs only
    transporter = nodemailer.createTransport({ jsonTransport: true } as any);
    return transporter;
  }
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  return transporter;
}

export type EmailPayload = { to: string; subject: string; html: string; text?: string };

export async function sendEmail(payload: EmailPayload): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const t = getTransporter();
    const info: any = await t.sendMail({ from: env.SMTP_FROM, ...payload });
    logger.info({ to: payload.to, subject: payload.subject, messageId: info.messageId }, 'Email sent');
    // if using Ethereal, log preview URL
    const preview = nodemailer.getTestMessageUrl(info);
    if (preview) logger.info({ preview }, 'Ethereal preview');
    return { success: true, messageId: info.messageId || 'stub-id' };
  } catch (e: any) {
    logger.error({ err: e.message, to: payload.to }, 'Email failed');
    return { success: false, error: e.message };
  }
}

export function templatedEmail(type: string, data: any): EmailPayload {
  let subject = 'Healthcare Notification';
  let html = `<p>Hello,</p><p>This is a notification.</p>`;
  if (type === 'BOOKING_CONFIRMATION') {
    subject = `Appointment Confirmed — ${data.slotStart}`;
    html = `<h2>Appointment Confirmed</h2><p>Dear ${data.patientName},</p><p>Your appointment with Dr. ${data.doctorName} on <b>${data.slotStart}</b> is confirmed.</p><p>Symptoms summary: ${data.symptoms || '—'}</p>`;
  } else if (type === 'CANCELLATION') {
    subject = `Appointment Cancelled — ${data.slotStart}`;
    html = `<h2>Appointment Cancelled</h2><p>Your appointment on ${data.slotStart} was cancelled. Reason: ${data.reason || 'N/A'}. Please rebook.</p>`;
  } else if (type === 'LEAVE_CANCELLATION') {
    subject = `Appointment Cancelled — Doctor on Leave`;
    html = `<h2>Doctor on Leave</h2><p>Your appointment with Dr. ${data.doctorName} on ${data.slotStart} was cancelled because the doctor is on leave. Please rebook another slot.</p>`;
  } else if (type === 'REMINDER') {
    subject = `Reminder: Appointment Tomorrow ${data.slotStart}`;
    html = `<h2>Reminder</h2><p>Your appointment with Dr. ${data.doctorName} is tomorrow at ${data.slotStart}.</p>`;
  } else if (type === 'MEDICATION_REMINDER') {
    subject = `Medication Reminder: ${data.drug}`;
    html = `<h2>Medication Reminder</h2><p>Time to take <b>${data.drug}</b> — ${data.dosage}, ${data.frequency}. Duration: ${data.duration}</p>`;
  }
  if (data.to) return { to: data.to, subject, html };
  return { to: data.recipient || 'patient@example.com', subject, html };
}

// Mock failure flag for testing
export let forceFailNext = false;
export function setForceFail(v: boolean) { forceFailNext = v; }

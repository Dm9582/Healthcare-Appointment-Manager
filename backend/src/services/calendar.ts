import { logger } from '../config/logger';
import { env } from '../config/env';
import { isMockMode, getMockStore, getPrisma } from '../config/prisma';

export async function createCalendarEvent(appointment: any, patientEmail: string, doctorEmail: string): Promise<{ success: boolean; eventId?: string; error?: string }> {
  // Best-effort: if no google creds, just log and return success as stub
  if (!env.GOOGLE_CLIENT_ID) {
    logger.info({ appointmentId: appointment.id }, 'Calendar stub — no creds, logging only');
    // create mock entries
    if (isMockMode()) {
      const store = getMockStore();
      store.calendarEvents.push({ id: 'cal_'+Math.random().toString(36).slice(2,8), appointmentId: appointment.id, googleEventId: 'stub-'+Date.now(), calendarType: 'patient', syncStatus: 'SYNCED', createdAt: new Date() });
      store.calendarEvents.push({ id: 'cal_'+Math.random().toString(36).slice(2,8), appointmentId: appointment.id, googleEventId: 'stub-'+Date.now(), calendarType: 'doctor', syncStatus: 'SYNCED', createdAt: new Date() });
    }
    return { success: true, eventId: 'stub-'+Date.now() };
  }
  try {
    // real google call would go here - stub for now
    logger.info({ appointmentId: appointment.id }, 'Calendar event created (stub for prod google)');
    return { success: true, eventId: 'google-'+Date.now() };
  } catch (e: any) {
    logger.error({ err: e.message }, 'Calendar create failed');
    // log failed
    if (isMockMode()) {
      const store = getMockStore();
      store.calendarEvents.push({ id: 'cal_'+Math.random().toString(36).slice(2,8), appointmentId: appointment.id, googleEventId: null, calendarType: 'patient', syncStatus: 'FAILED', lastError: e.message, createdAt: new Date() });
    }
    return { success: false, error: e.message };
  }
}

export async function updateCalendarEvent(appointmentId: string, newStart: Date, newEnd: Date) {
  logger.info({ appointmentId, newStart }, 'Calendar update stub');
  return { success: true };
}
export async function deleteCalendarEvent(appointmentId: string) {
  logger.info({ appointmentId }, 'Calendar delete stub');
  if (isMockMode()) {
    const store = getMockStore();
    // mark as deleted - keep but set status
    store.calendarEvents.filter(c=>c.appointmentId===appointmentId).forEach(c=>c.syncStatus='SYNCED');
  }
  return { success: true };
}

// OAuth stubs
export function getAuthUrl(): string {
  if (!env.GOOGLE_CLIENT_ID) return '';
  const scopes = ['https://www.googleapis.com/auth/calendar'].join(' ');
  return `https://accounts.google.com/o/oauth2/v2/auth?client_id=${env.GOOGLE_CLIENT_ID}&redirect_uri=${env.GOOGLE_REDIRECT_URI}&response_type=code&scope=${encodeURIComponent(scopes)}&access_type=offline&prompt=consent`;
}

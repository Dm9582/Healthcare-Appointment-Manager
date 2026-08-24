import cron from 'node-cron';
import { isMockMode, getMockStore, getPrisma } from '../config/prisma';
import { logger } from '../config/logger';
import { retryFailedNotifications, enqueueNotification } from '../services/notifications';

export function startJobs() {
  // Expired holds cleanup every minute
  cron.schedule('* * * * *', async ()=>{
    try {
      if (isMockMode()){
        const store=getMockStore();
        const now=new Date();
        let cleaned=0;
        for (const a of store.appointments){
          if (a.status==='HELD' && a.holdExpiresAt && new Date(a.holdExpiresAt) < now){
            a.status='CANCELLED';
            cleaned++;
          }
        }
        if (cleaned) logger.info({ cleaned }, 'Expired holds cleaned');
      } else {
        const prisma=getPrisma();
        const res=await prisma.appointment.updateMany({ where:{ status:'HELD', holdExpiresAt:{ lt:new Date() } }, data:{ status:'CANCELLED' } });
        if ((res as any).count) logger.info({ count:(res as any).count }, 'Expired holds cleaned');
      }
    } catch(e:any){ logger.error({ err:e.message }, 'Hold cleanup failed'); }
  });

  // Email retry every 30s (using 1 min cron for simplicity)
  cron.schedule('* * * * *', async ()=>{
    try{ await retryFailedNotifications(); } catch(e:any){ logger.error({ err:e.message }, 'Retry failed'); }
  });

  // Appointment reminders — check every minute for demo (prod would be hourly)
  cron.schedule('* * * * *', async ()=>{
    try{
      if (isMockMode()){
        const store=getMockStore();
        const now=new Date();
        const in24h=new Date(now.getTime()+24*3600000);
        const upcoming=store.appointments.filter(a=>a.status==='CONFIRMED' && new Date(a.slotStart) > now && new Date(a.slotStart) <= in24h);
        // avoid duplicate: check if already notified today (simple in-memory flag)
        for (const ap of upcoming){
          // throttle: only if slotStart is ~24h away (+-30min window) and we haven't sent today
          const diff = new Date(ap.slotStart).getTime() - now.getTime();
          if (Math.abs(diff - 24*3600000) < 1800000){
            const patient=store.users.find(u=>u.id===ap.patientId);
            if (patient?.email){
              // check if already a reminder today for this appointment
              const already=store.notificationLogs.find(n=>n.relatedId===ap.id && n.type==='REMINDER' && n.createdAt.toDateString()===now.toDateString());
              if (!already) {
                await enqueueNotification('REMINDER', patient.email, { slotStart: ap.slotStart, doctorName: 'Doctor' }, 'Appointment', ap.id);
                logger.info({ appointmentId: ap.id }, '24h reminder sent');
              }
            }
          }
        }
        // medication reminders
        const due = store.medicationReminders.filter(m=> m.status==='PENDING' && new Date(m.nextSendAt) <= now);
        for (const mr of due){
          const vn=store.visitNotes.find(v=>v.id===mr.visitNoteId);
          const ap=store.appointments.find(a=>a.id===vn?.appointmentId);
          const patient=store.users.find(u=>u.id===ap?.patientId);
          if (patient?.email){
            await enqueueNotification('MEDICATION_REMINDER', patient.email, { drug:mr.drug, dosage:mr.dosage, frequency:mr.frequency, duration:mr.duration }, 'MedicationReminder', mr.id);
            mr.status='SENT'; mr.lastSentAt=new Date();
            // schedule next based on frequency
            // simple: daily => +24h, twice daily => +12h, 8 hourly => +8h
            let hours=24;
            if (mr.frequency.toLowerCase().includes('twice')||mr.frequency.includes('2')) hours=12;
            else if (mr.frequency.includes('8')) hours=8;
            else if (mr.frequency.includes('6')) hours=6;
            mr.nextSendAt=new Date(now.getTime()+hours*3600000);
            mr.status='PENDING'; // re-queue
            logger.info({ drug:mr.drug }, 'Medication reminder sent');
          }
        }
      }
    }catch(e:any){ logger.error({ err:e.message }, 'Reminder job failed'); }
  });

  logger.info('Background jobs started');
}

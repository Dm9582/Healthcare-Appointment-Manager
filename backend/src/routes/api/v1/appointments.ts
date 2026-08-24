import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize, AuthRequest } from '../../../middleware/auth';
import { isMockMode, getMockStore, getPrisma } from '../../../config/prisma';
import { isSlotAvailable } from '../../../services/availability';
import { addMinutes } from '../../../utils/helpers';
import { generatePreVisit } from '../../../services/llm';
import { enqueueNotification } from '../../../services/notifications';
import { createCalendarEvent, updateCalendarEvent, deleteCalendarEvent } from '../../../services/calendar';
import { logger } from '../../../config/logger';

const router = Router();

const holdSchema = z.object({ doctorId: z.string(), slotStart: z.string().datetime(), slotEnd: z.string().datetime().optional() });

// POST /hold
router.post('/hold', authenticate, authorize('PATIENT','ADMIN'), async (req: AuthRequest, res, next)=>{
  try {
    const { doctorId, slotStart, slotEnd } = holdSchema.parse(req.body);
    const start = new Date(slotStart);
    let end = slotEnd ? new Date(slotEnd) : null;
    if (!end) {
      // compute end from doctor slot duration
      let duration = 30;
      if (isMockMode()){
        const store=getMockStore();
        const d=store.doctorProfiles.find(x=>x.id===doctorId);
        duration=d?.slotDurationMinutes||30;
      } else {
        const doc=await getPrisma().doctorProfile.findUnique({ where:{ id:doctorId } });
        duration=(doc as any)?.slotDurationMinutes||30;
      }
      end = addMinutes(start, duration);
    }
    // check availability
    const available = await isSlotAvailable(doctorId, start);
    if (!available) return res.status(409).json({ success:false, error:'Slot not available' });

    // transaction with unique constraint
    let appointment: any;
    const holdExpiresAt = addMinutes(new Date(), 10);
    if (isMockMode()){
      const store=getMockStore();
      // check unique constraint manually
      const exists = store.appointments.find(a=>a.doctorId===doctorId && new Date(a.slotStart).toISOString()===start.toISOString() && (a.status==='HELD' && (!a.holdExpiresAt || new Date(a.holdExpiresAt)>new Date()) || a.status==='CONFIRMED'));
      if (exists) return res.status(409).json({ success:false, error:'Slot already booked (concurrent)' });
      appointment = { id:'a_'+Date.now()+'_'+Math.random().toString(36).slice(2,5), patientId: req.user!.id, doctorId, slotStart:start, slotEnd:end, status:'HELD', holdExpiresAt, createdAt:new Date(), updatedAt:new Date() };
      store.appointments.push(appointment);
    } else {
      const prisma=getPrisma();
      try {
        appointment = await prisma.$transaction(async (tx:any)=>{
          // check existing
          const existing = await tx.appointment.findFirst({ where:{ doctorId, slotStart:start, status:{ in:['HELD','CONFIRMED'] } } });
          if (existing) {
            if (existing.status==='HELD' && existing.holdExpiresAt && new Date(existing.holdExpiresAt) < new Date()) {
              // expired hold, delete it and allow
              await tx.appointment.delete({ where:{ id: existing.id } });
            } else {
              throw Object.assign(new Error('Slot already booked'), { status:409 });
            }
          }
          return tx.appointment.create({ data:{ patientId:req.user!.id, doctorId, slotStart:start, slotEnd:end, status:'HELD', holdExpiresAt } });
        });
      } catch(e:any){
        if (e.status===409) return res.status(409).json({ success:false, error:e.message });
        if (e.code==='P2002') return res.status(409).json({ success:false, error:'Slot already booked (unique constraint)' });
        throw e;
      }
    }
    logger.info({ appointmentId: appointment.id, doctorId, slotStart }, 'Hold created');
    res.status(201).json({ success:true, data:appointment });
  } catch(e){ next(e); }
});

// POST /:id/confirm with symptoms
const confirmSchema = z.object({ rawSymptoms: z.string().min(5), duration: z.string().optional(), severity: z.string().optional(), existingConditions: z.string().optional() });

router.post('/:id/confirm', authenticate, async (req: AuthRequest, res, next)=>{
  try{
    const { id } = req.params;
    const body = confirmSchema.parse(req.body);
    let appointment: any;
    if (isMockMode()){
      const store=getMockStore();
      appointment=store.appointments.find(a=>a.id===id);
      if (!appointment) return res.status(404).json({success:false,error:'Appointment not found'});
      if (appointment.patientId !== req.user!.id && req.user!.role!=='ADMIN') return res.status(403).json({success:false,error:'Not owner'});
      if (appointment.status !== 'HELD') return res.status(400).json({success:false,error:'Not in HELD status'});
      if (appointment.holdExpiresAt && new Date(appointment.holdExpiresAt) < new Date()) {
        appointment.status='CANCELLED';
        return res.status(410).json({success:false,error:'Hold expired'});
      }
      appointment.status='CONFIRMED';
      appointment.updatedAt=new Date();
      // create symptom form
      const pre = await generatePreVisit(body.rawSymptoms);
      const sf = { id:'sf_'+Date.now(), appointmentId:id, rawSymptoms:body.rawSymptoms, duration:body.duration, severity:body.severity, existingConditions:body.existingConditions, structured: pre.data, urgencyLevel: (pre.data as any)?.urgencyLevel||'Low', llmStatus: pre.status==='SUCCESS'?'SUCCESS':'FAILED', llmRaw: pre.raw, createdAt:new Date() };
      store.symptomForms.push(sf);
      // enqueue emails (best-effort, don't fail booking)
      const doctor = store.doctorProfiles.find(d=>d.id===appointment.doctorId);
      const docUser = store.users.find(u=>u.id===doctor?.userId);
      const patientUser = store.users.find(u=>u.id===appointment.patientId);
      enqueueNotification('BOOKING_CONFIRMATION', patientUser?.email||'patient@test.com', { patientName: patientUser?.name, doctorName: docUser?.name, slotStart: appointment.slotStart, symptoms: body.rawSymptoms }, 'Appointment', appointment.id).catch(()=>{});
      if (docUser?.email) enqueueNotification('BOOKING_CONFIRMATION', docUser.email, { patientName: patientUser?.name, doctorName: docUser.name, slotStart: appointment.slotStart, symptoms: body.rawSymptoms }, 'Appointment', appointment.id).catch(()=>{});
      // calendar best-effort
      createCalendarEvent(appointment, patientUser?.email||'', docUser?.email||'').catch(()=>{});
      res.json({ success:true, data:{ appointment, symptomForm: sf } });
    } else {
      const prisma=getPrisma();
      const appt=await prisma.appointment.findUnique({ where:{ id } });
      if (!appt) return res.status(404).json({success:false,error:'Not found'});
      if ((appt as any).patientId !== req.user!.id && req.user!.role!=='ADMIN') return res.status(403).json({success:false,error:'Not owner'});
      if ((appt as any).status !== 'HELD') return res.status(400).json({success:false,error:'Not in HELD'});
      if ((appt as any).holdExpiresAt && new Date((appt as any).holdExpiresAt) < new Date()) return res.status(410).json({success:false,error:'Hold expired'});
      // transaction confirm + create symptom
      const pre = await generatePreVisit(body.rawSymptoms);
      appointment = await prisma.$transaction(async (tx:any)=>{
        const updated=await tx.appointment.update({ where:{ id }, data:{ status:'CONFIRMED' } });
        await tx.symptomForm.create({ data:{ appointmentId:id, rawSymptoms:body.rawSymptoms, duration:body.duration, severity:body.severity, existingConditions:body.existingConditions, structured: pre.data as any, urgencyLevel:(pre.data as any)?.urgencyLevel||'Low', llmStatus: pre.status as any, llmRaw: pre.raw } });
        return updated;
      });
      // notifications async
      res.json({ success:true, data:{ appointment } });
      // after response, do side effects
      const doctor = await prisma.doctorProfile.findUnique({ where:{ id:(appointment as any).doctorId }, include:{ user:true } as any });
      const patient = await prisma.user.findUnique({ where:{ id:(appointment as any).patientId } });
      enqueueNotification('BOOKING_CONFIRMATION', (patient as any).email, { patientName:(patient as any).name, doctorName:(doctor as any).user.name, slotStart:(appointment as any).slotStart, symptoms:body.rawSymptoms }, 'Appointment', id).catch(()=>{});
      enqueueNotification('BOOKING_CONFIRMATION', (doctor as any).user.email, { patientName:(patient as any).name, doctorName:(doctor as any).user.name, slotStart:(appointment as any).slotStart, symptoms:body.rawSymptoms }, 'Appointment', id).catch(()=>{});
      createCalendarEvent(appointment, (patient as any).email, (doctor as any).user.email).catch(()=>{});
    }
  }catch(e){next(e);}
});

// GET / (role filtered)
router.get('/', authenticate, async (req:AuthRequest,res,next)=>{
  try{
    let list:any[]=[];
    if (isMockMode()){
      const store=getMockStore();
      if (req.user!.role==='PATIENT') list=store.appointments.filter(a=>a.patientId===req.user!.id);
      else if (req.user!.role==='DOCTOR') {
        const doc=store.doctorProfiles.find(d=>d.userId===req.user!.id);
        list=doc? store.appointments.filter(a=>a.doctorId===doc.id):[];
      } else {
        list=store.appointments;
        // filters
        const { doctor, date, status } = req.query as any;
        if (doctor) list=list.filter(a=>a.doctorId===doctor);
        if (status) list=list.filter(a=>a.status===status);
        if (date) list=list.filter(a=> new Date(a.slotStart).toISOString().slice(0,10)===date);
      }
      // enrich with symptom urgency
      list=list.map(a=>{
        const sf=store.symptomForms.find(s=>s.appointmentId===a.id);
        const vn=store.visitNotes.find(v=>v.appointmentId===a.id);
        const pat=store.users.find(u=>u.id===a.patientId);
        const doc=store.doctorProfiles.find(d=>d.id===a.doctorId);
        const docUser=store.users.find(u=>u.id===doc?.userId);
        return { ...a, symptomForm:sf, visitNote:vn, patient:pat, doctor:doc, doctorUser:docUser };
      });
    } else {
      const prisma=getPrisma();
      if (req.user!.role==='PATIENT') list=await prisma.appointment.findMany({ where:{ patientId:req.user!.id }, include:{ symptomForm:true, visitNote:true } as any, orderBy:{ slotStart:'desc' } });
      else if (req.user!.role==='DOCTOR') {
        const doc=await prisma.doctorProfile.findUnique({ where:{ userId:req.user!.id } });
        list=doc? await prisma.appointment.findMany({ where:{ doctorId:(doc as any).id }, include:{ symptomForm:true, visitNote:true } as any, orderBy:{ slotStart:'desc' } }):[];
      } else {
        const where:any={};
        const { doctor, date, status } = req.query as any;
        if (doctor) where.doctorId=doctor;
        if (status) where.status=status;
        if (date) { const d=new Date(date); where.slotStart={ gte:new Date(date+'T00:00:00'), lte:new Date(date+'T23:59:59') }; }
        list=await prisma.appointment.findMany({ where, include:{ symptomForm:true, visitNote:true } as any, orderBy:{ slotStart:'desc' } });
      }
    }
    res.json({ success:true, data:list });
  }catch(e){next(e);}
});

router.get('/:id', authenticate, async (req:AuthRequest,res,next)=>{
  try{
    const { id }=req.params;
    let appt:any;
    if (isMockMode()){
      const store=getMockStore();
      appt=store.appointments.find(a=>a.id===id);
      if (appt){
        appt.symptomForm=store.symptomForms.find(s=>s.appointmentId===id);
        appt.visitNote=store.visitNotes.find(v=>v.appointmentId===id);
        const pat=store.users.find(u=>u.id===appt.patientId);
        const doc=store.doctorProfiles.find(d=>d.id===appt.doctorId);
        appt.patient=pat; appt.doctor=doc;
      }
    } else {
      appt=await getPrisma().appointment.findUnique({ where:{ id }, include:{ symptomForm:true, visitNote:true } as any });
    }
    if (!appt) return res.status(404).json({success:false,error:'Not found'});
    // auth check: patient owns, doctor of appointment, admin
    if (req.user!.role==='PATIENT' && appt.patientId!==req.user!.id) return res.status(403).json({success:false,error:'Forbidden'});
    if (req.user!.role==='DOCTOR'){
      // find doctor profile
      let docId:string|null=null;
      if (isMockMode()){
        const doc=getMockStore().doctorProfiles.find(d=>d.userId===req.user!.id);
        docId=doc?.id||null;
      } else {
        const doc=await getPrisma().doctorProfile.findUnique({ where:{ userId:req.user!.id } });
        docId=(doc as any)?.id||null;
      }
      if (appt.doctorId!==docId) return res.status(403).json({success:false,error:'Forbidden'});
    }
    res.json({success:true,data:appt});
  }catch(e){next(e);}
});

// cancel
router.post('/:id/cancel', authenticate, async (req:AuthRequest,res,next)=>{
  try{
    const { id }=req.params;
    const { reason }=req.body||{};
    let appt:any;
    if (isMockMode()){
      const store=getMockStore();
      appt=store.appointments.find(a=>a.id===id);
      if (!appt) return res.status(404).json({success:false,error:'Not found'});
      if (appt.patientId!==req.user!.id && req.user!.role!=='ADMIN') {
        // doctor can cancel own?
        const doc=store.doctorProfiles.find(d=>d.userId===req.user!.id);
        if (!doc || doc.id!==appt.doctorId) return res.status(403).json({success:false,error:'Forbidden'});
      }
      appt.status='CANCELLED'; appt.updatedAt=new Date();
      const patient=store.users.find(u=>u.id===appt.patientId);
      const doctor=store.doctorProfiles.find(d=>d.id===appt.doctorId);
      const docUser=store.users.find(u=>u.id===doctor?.userId);
      enqueueNotification('CANCELLATION', patient?.email||'', { slotStart: appt.slotStart, reason }, 'Appointment', id).catch(()=>{});
      if (docUser?.email) enqueueNotification('CANCELLATION', docUser.email, { slotStart: appt.slotStart, reason }, 'Appointment', id).catch(()=>{});
      deleteCalendarEvent(id).catch(()=>{});
      res.json({success:true,data:appt});
    } else {
      const prisma=getPrisma();
      appt=await prisma.appointment.findUnique({ where:{ id } });
      if (!appt) return res.status(404).json({success:false,error:'Not found'});
      const updated=await prisma.appointment.update({ where:{ id }, data:{ status:'CANCELLED' } });
      res.json({success:true,data:updated});
      // side effects
      deleteCalendarEvent(id).catch(()=>{});
    }
  }catch(e){next(e);}
});

// reschedule: cancel old, hold new
router.post('/:id/reschedule', authenticate, async (req:AuthRequest,res,next)=>{
  try{
    const { id }=req.params;
    const { newSlotStart }=req.body;
    if (!newSlotStart) return res.status(400).json({success:false,error:'newSlotStart required'});
    let appt:any;
    if (isMockMode()){
      const store=getMockStore();
      appt=store.appointments.find(a=>a.id===id);
      if (!appt) return res.status(404).json({success:false,error:'Not found'});
      if (appt.patientId!==req.user!.id) return res.status(403).json({success:false,error:'Not owner'});
      const newStart=new Date(newSlotStart);
      const available=await isSlotAvailable(appt.doctorId, newStart);
      if (!available) return res.status(409).json({success:false,error:'New slot not available'});
      // update slot
      const duration = (new Date(appt.slotEnd).getTime()-new Date(appt.slotStart).getTime())/60000;
      appt.slotStart=newStart;
      appt.slotEnd=addMinutes(newStart, duration);
      appt.updatedAt=new Date();
      updateCalendarEvent(id, appt.slotStart, appt.slotEnd).catch(()=>{});
      enqueueNotification('RESCHEDULE', store.users.find(u=>u.id===appt.patientId)?.email||'', { slotStart: appt.slotStart }, 'Appointment', id).catch(()=>{});
      res.json({success:true,data:appt});
    } else {
      const prisma=getPrisma();
      appt=await prisma.appointment.findUnique({ where:{ id } });
      if (!appt) return res.status(404).json({success:false,error:'Not found'});
      const newStart=new Date(newSlotStart);
      const duration=(new Date((appt as any).slotEnd).getTime()-new Date((appt as any).slotStart).getTime())/60000;
      const newEnd=addMinutes(newStart, duration);
      const updated=await prisma.appointment.update({ where:{ id }, data:{ slotStart:newStart, slotEnd:newEnd } });
      res.json({success:true,data:updated});
      updateCalendarEvent(id, newStart, newEnd).catch(()=>{});
    }
  }catch(e){next(e);}
});

export default router;

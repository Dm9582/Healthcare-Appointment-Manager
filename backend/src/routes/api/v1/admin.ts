import { Router } from 'express';
import { authenticate, authorize, AuthRequest } from '../../../middleware/auth';
import { isMockMode, getMockStore, getPrisma } from '../../../config/prisma';

const router = Router();

router.get('/appointments', authenticate, authorize('ADMIN'), async (req:AuthRequest,res,next)=>{
  try{
    const { doctor, date, status } = req.query as any;
    let list:any[]=[];
    if (isMockMode()){
      const store=getMockStore();
      list=store.appointments;
      if (doctor) list=list.filter(a=>a.doctorId===doctor);
      if (status) list=list.filter(a=>a.status===status);
      if (date) list=list.filter(a=> new Date(a.slotStart).toISOString().slice(0,10)===date);
      list=list.map(a=>{
        const pat=store.users.find(u=>u.id===a.patientId);
        const doc=store.doctorProfiles.find(d=>d.id===a.doctorId);
        const docUser=store.users.find(u=>u.id===doc?.userId);
        return { ...a, patient:pat, doctor:doc, doctorUser:docUser, symptomForm: store.symptomForms.find(s=>s.appointmentId===a.id) };
      });
    } else {
      const where:any={};
      if (doctor) where.doctorId=doctor;
      if (status) where.status=status;
      if (date) where.slotStart={ gte:new Date(date+'T00:00:00'), lte:new Date(date+'T23:59:59') };
      list=await getPrisma().appointment.findMany({ where, include:{ symptomForm:true, visitNote:true } as any, orderBy:{ slotStart:'desc' } });
    }
    res.json({ success:true, data:list });
  }catch(e){next(e);}
});

router.get('/audit', authenticate, authorize('ADMIN'), async (req,res,next)=>{
  try{
    let logs:any[]=[];
    if (isMockMode()){
      logs=getMockStore().auditLogs.slice().reverse();
    } else {
      logs=await getPrisma().auditLog.findMany({ orderBy:{ createdAt:'desc' } as any, take:100 });
    }
    res.json({ success:true, data:logs });
  }catch(e){next(e);}
});

router.get('/notifications', authenticate, authorize('ADMIN'), async (req,res,next)=>{
  try{
    let logs:any[]=[];
    if (isMockMode()){
      logs=getMockStore().notificationLogs.slice().reverse();
    } else {
      logs=await getPrisma().notificationLog.findMany({ orderBy:{ createdAt:'desc' } as any, take:100 });
    }
    res.json({ success:true, data:logs });
  }catch(e){next(e);}
});

router.get('/stats', authenticate, authorize('ADMIN'), async (req,res,next)=>{
  try{
    if (isMockMode()){
      const store=getMockStore();
      res.json({ success:true, data:{
        users: store.users.length,
        doctors: store.doctorProfiles.length,
        appointments: store.appointments.length,
        held: store.appointments.filter(a=>a.status==='HELD').length,
        confirmed: store.appointments.filter(a=>a.status==='CONFIRMED').length,
        cancelled: store.appointments.filter(a=>a.status==='CANCELLED').length,
        llmFailed: [...store.symptomForms, ...store.visitNotes].filter((x:any)=>x.llmStatus==='FAILED').length,
        notificationsPending: store.notificationLogs.filter(n=>n.status==='PENDING').length,
        notificationsFailed: store.notificationLogs.filter(n=>n.status==='FAILED').length,
      }});
    } else {
      const prisma=getPrisma();
      const [users, doctors, appts]=await Promise.all([
        prisma.user.count(), prisma.doctorProfile.count(), prisma.appointment.count()
      ]);
      res.json({ success:true, data:{ users, doctors, appointments: appts }});
    }
  }catch(e){next(e);}
});

export default router;

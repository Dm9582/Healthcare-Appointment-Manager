import { Router } from 'express';
import { authenticate, AuthRequest } from '../../../middleware/auth';
import { isMockMode, getMockStore, getPrisma } from '../../../config/prisma';
import { logger } from '../../../config/logger';

const router = Router();

router.post('/intent', authenticate, async (req: AuthRequest, res, next)=>{
  try{
    const { appointmentId } = req.body;
    if (!appointmentId) return res.status(400).json({ success:false, error:'appointmentId required' });
    let appointment:any;
    if (isMockMode()){
      const store=getMockStore() as any;
      appointment=store.appointments.find((a:any)=>a.id===appointmentId);
      if (!appointment) return res.status(404).json({ success:false, error:'Appointment not found' });
      const doctor=store.doctorProfiles.find((d:any)=>d.id===appointment.doctorId);
      const amount = (doctor?.consultationFee || 300) * 100;
      const intent={ id:'pi_'+Date.now(), amount, currency:'inr', status:'succeeded', appointmentId, created: new Date().toISOString() };
      appointment.paymentStatus='succeeded';
      appointment.paymentIntent=intent;
      logger.info({ appointmentId, amount }, 'Mock payment succeeded');
      return res.json({ success:true, data:intent });
    } else {
      const prisma=getPrisma() as any;
      appointment=await prisma.appointment.findUnique({ where:{ id:appointmentId } });
      if (!appointment) return res.status(404).json({ success:false, error:'Not found' });
      const intent={ id:'pi_'+Date.now(), status:'succeeded', appointmentId };
      await prisma.appointment.update({ where:{ id:appointmentId }, data:{ paymentStatus:'succeeded' } as any });
      return res.json({ success:true, data:intent });
    }
  }catch(e){next(e);}
});

router.get('/:appointmentId', authenticate, async (req: AuthRequest, res, next)=>{
  try{
    const { appointmentId }=req.params;
    let ap:any;
    if (isMockMode()){
      const store=getMockStore() as any;
      ap=store.appointments.find((a:any)=>a.id===appointmentId);
    } else {
      ap=await (getPrisma() as any).appointment.findUnique({ where:{ id:appointmentId } });
    }
    if (!ap) return res.status(404).json({ success:false, error:'Not found' });
    res.json({ success:true, data:{ paymentStatus: (ap as any).paymentStatus || 'pending', paymentIntent: (ap as any).paymentIntent || null } });
  }catch(e){next(e);}
});

export default router;

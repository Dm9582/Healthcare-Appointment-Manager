import { Router } from 'express';
import { z } from 'zod';
import { authenticate, authorize, AuthRequest } from '../../../middleware/auth';
import { isMockMode, getMockStore, getPrisma } from '../../../config/prisma';
import { getAvailableSlots } from '../../../services/availability';

const router = Router();

// Public/protected search
router.get('/', authenticate, async (req: AuthRequest, res, next)=>{
  try {
    const { specialisation, date } = req.query as any;
    let doctors: any[] = [];
    if (isMockMode()){
      const store = getMockStore();
      doctors = store.doctorProfiles.map(d=>{
        const u = store.users.find(u=>u.id===d.userId);
        return { ...d, user: u };
      });
      if (specialisation) doctors = doctors.filter(d=> d.specialisation.toLowerCase().includes(specialisation.toLowerCase()));
      // date filter not needed for list; availability computed per doctor
    } else {
      const prisma = getPrisma();
      const where: any = {};
      if (specialisation) where.specialisation = { contains: specialisation, mode:'insensitive' };
      doctors = await prisma.doctorProfile.findMany({ where, include:{ user:true } as any });
    }
    res.json({ success:true, data: doctors });
  } catch(e){ next(e); }
});

router.get('/:id/availability', authenticate, async (req, res, next)=>{
  try {
    const { id } = req.params;
    const date = req.query.date as string;
    if (!date) return res.status(400).json({ success:false, error:'date query required YYYY-MM-DD' });
    const slots = await getAvailableSlots(id, date);
    res.json({ success:true, data: slots });
  } catch(e){ next(e); }
});

// Admin create doctor
const createSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6),
  specialisation: z.string().min(2),
  workingHours: z.any(),
  slotDurationMinutes: z.number().min(5).max(120),
  consultationFee: z.number().optional()
});

router.post('/', authenticate, authorize('ADMIN'), async (req: AuthRequest, res, next)=>{
  try {
    const body = createSchema.parse(req.body);
    const bcrypt = await import('bcryptjs');
    const hashed = await bcrypt.hash(body.password, 10);
    let doctor: any;
    if (isMockMode()){
      const store = getMockStore();
      if (store.users.find(u=>u.email===body.email)) return res.status(409).json({ success:false, error:'Email exists' });
      const user = { id: 'u_'+Date.now(), email:body.email, password:hashed, name:body.name, role:'DOCTOR', createdAt:new Date() };
      store.users.push(user);
      doctor = { id:'d_'+Date.now(), userId:user.id, specialisation:body.specialisation, workingHours:body.workingHours, slotDurationMinutes:body.slotDurationMinutes, consultationFee:body.consultationFee, createdAt: new Date() };
      store.doctorProfiles.push(doctor);
    } else {
      const prisma = getPrisma();
      const user = await prisma.user.create({ data:{ email:body.email, password:hashed, name:body.name, role:'DOCTOR' as any } });
      doctor = await prisma.doctorProfile.create({ data:{ userId:user.id, specialisation:body.specialisation, workingHours:body.workingHours, slotDurationMinutes:body.slotDurationMinutes, consultationFee:body.consultationFee } as any });
    }
    res.status(201).json({ success:true, data: doctor });
  } catch(e){ next(e); }
});

router.get('/:id', authenticate, async (req,res,next)=>{
  try{
    const { id } = req.params;
    let doc:any;
    if (isMockMode()){
      const store=getMockStore();
      doc=store.doctorProfiles.find(d=>d.id===id);
      if (doc) doc.user = store.users.find(u=>u.id===doc.userId);
    } else {
      doc=await getPrisma().doctorProfile.findUnique({ where:{ id }, include:{ user:true } as any });
    }
    if (!doc) return res.status(404).json({ success:false, error:'Not found' });
    res.json({ success:true, data:doc });
  }catch(e){next(e);}
});

router.put('/:id', authenticate, authorize('ADMIN'), async (req,res,next)=>{
  try{
    const { id }= req.params;
    const data = req.body;
    let doc:any;
    if (isMockMode()){
      const store=getMockStore();
      const idx=store.doctorProfiles.findIndex(d=>d.id===id);
      if(idx<0) return res.status(404).json({success:false,error:'Not found'});
      store.doctorProfiles[idx]={ ...store.doctorProfiles[idx], ...data };
      doc=store.doctorProfiles[idx];
    } else {
      doc=await getPrisma().doctorProfile.update({ where:{ id }, data });
    }
    res.json({success:true,data:doc});
  }catch(e){next(e);}
});

router.delete('/:id', authenticate, authorize('ADMIN'), async (req,res,next)=>{
  try{
    const {id}=req.params;
    if (isMockMode()){
      const store=getMockStore();
      const idx=store.doctorProfiles.findIndex(d=>d.id===id);
      if(idx<0) return res.status(404).json({success:false,error:'Not found'});
      const doctor=store.doctorProfiles[idx];
      // delete user as well
      store.doctorProfiles.splice(idx,1);
      const uIdx=store.users.findIndex(u=>u.id===doctor.userId);
      if(uIdx>=0) store.users.splice(uIdx,1);
    } else {
      await getPrisma().doctorProfile.delete({ where:{ id } });
    }
    res.json({success:true, data:{}});
  }catch(e){next(e);}
});

export default router;

import { Router } from 'express';
import { authenticate, AuthRequest } from '../../../middleware/auth';
import { isMockMode, getMockStore } from '../../../config/prisma';

const router = Router();

router.post('/', authenticate, async (req: AuthRequest, res, next)=>{
  try{
    const { doctorId, desiredDate }=req.body;
    if (!doctorId || !desiredDate) return res.status(400).json({ success:false, error:'doctorId and desiredDate required' });
    let entry:any;
    if (isMockMode()){
      const store=getMockStore() as any;
      if (!store.waitingList) store.waitingList=[];
      entry={ id:'wl_'+Date.now(), doctorId, patientId: req.user!.id, desiredDate: new Date(desiredDate), status:'PENDING', createdAt:new Date() };
      store.waitingList.push(entry);
    }
    res.status(201).json({ success:true, data:entry });
  }catch(e){next(e);}
});

router.get('/', authenticate, async (req: AuthRequest, res, next)=>{
  try{
    let list:any[]=[];
    if (isMockMode()){
      const store=getMockStore() as any;
      list=(store.waitingList||[]).filter((w:any)=> req.user!.role==='ADMIN' || w.patientId===req.user!.id);
    }
    res.json({ success:true, data:list });
  }catch(e){next(e);}
});

router.get('/doctor/:id', authenticate, async (req, res, next)=>{
  try{
    const { id }=req.params;
    let list:any[]=[];
    if (isMockMode()){
      const store=getMockStore() as any;
      list=(store.waitingList||[]).filter((w:any)=>w.doctorId===id);
    }
    res.json({ success:true, data:list });
  }catch(e){next(e);}
});

export default router;

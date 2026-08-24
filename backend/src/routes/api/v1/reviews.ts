import { Router } from 'express';
import { z } from 'zod';
import { authenticate, AuthRequest } from '../../../middleware/auth';
import { isMockMode, getMockStore, getPrisma } from '../../../config/prisma';

const router = Router();

const createSchema = z.object({ doctorId: z.string(), rating: z.number().min(1).max(5), comment: z.string().min(5).max(500) });

router.post('/', authenticate, async (req: AuthRequest, res, next)=>{
  try{
    const { doctorId, rating, comment } = createSchema.parse(req.body);
    let review:any;
    if (isMockMode()){
      const store=getMockStore() as any;
      if (!store.reviews) store.reviews=[];
      review={ id:'rv_'+Date.now(), doctorId, patientId: req.user!.id, rating, comment, createdAt:new Date() };
      store.reviews.push(review);
    } else {
      const prisma=getPrisma() as any;
      review=await prisma.review.create({ data:{ doctorId, patientId:req.user!.id, rating, comment } });
    }
    res.status(201).json({ success:true, data:review });
  }catch(e){next(e);}
});

router.get('/doctors/:id/reviews', async (req, res, next)=>{
  try{
    const { id }=req.params;
    let reviews:any[]=[];
    if (isMockMode()){
      const store=getMockStore() as any;
      reviews=(store.reviews||[]).filter((r:any)=>r.doctorId===id).sort((a:any,b:any)=> new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());
    } else {
      reviews=await (getPrisma() as any).review.findMany({ where:{ doctorId:id }, orderBy:{ createdAt:'desc' } });
    }
    const avg = reviews.length ? (reviews.reduce((s:number,r:any)=>s+r.rating,0)/reviews.length).toFixed(1) : null;
    res.json({ success:true, data:{ reviews, avgRating: avg ? parseFloat(avg): null, count: reviews.length } });
  }catch(e){next(e);}
});

router.get('/', authenticate, async (req, res, next)=>{
  try{
    let reviews:any[]=[];
    if (isMockMode()){
      const store=getMockStore() as any;
      reviews=(store.reviews||[]).slice().reverse().slice(0,50);
    } else {
      reviews=await (getPrisma() as any).review.findMany({ take:50, orderBy:{ createdAt:'desc' } });
    }
    res.json({ success:true, data:reviews });
  }catch(e){next(e);}
});

export default router;

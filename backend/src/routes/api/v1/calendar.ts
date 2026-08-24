import { Router } from 'express';
import { authenticate, AuthRequest } from '../../../middleware/auth';
import { getAuthUrl } from '../../../services/calendar';
import { isMockMode, getMockStore } from '../../../config/prisma';

const router = Router();

router.get('/auth', authenticate, async (req:AuthRequest,res)=>{
  const url = getAuthUrl();
  if (!url) return res.json({ success:true, data:{ url: null, message:'Calendar not configured — stub mode' } });
  res.json({ success:true, data:{ url } });
});

router.get('/callback', async (req,res)=>{
  const { code } = req.query;
  // stub: store token encrypted
  res.json({ success:true, data:{ code, message:'OAuth callback stub — token would be stored encrypted' } });
});

router.get('/events', authenticate, async (req:AuthRequest,res)=>{
  let events:any[]=[];
  if (isMockMode()){
    const uid = req.query.appointmentId as string;
    const store=getMockStore();
    events = uid ? store.calendarEvents.filter(c=>c.appointmentId===uid) : store.calendarEvents;
  }
  res.json({ success:true, data:events });
});

export default router;

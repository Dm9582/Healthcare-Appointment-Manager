import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../../config/env';
import { isMockMode, getMockStore, getPrisma } from '../../../config/prisma';
import { authenticate, AuthRequest } from '../../../middleware/auth';
import { logger } from '../../../config/logger';

const router = Router();

const registerSchema = z.object({ email: z.string().email(), password: z.string().min(6), name: z.string().min(2), role: z.enum(['PATIENT','DOCTOR']).optional() });
const loginSchema = z.object({ email: z.string().email(), password: z.string() });

router.post('/register', async (req, res, next)=>{
  try {
    const { email, password, name, role } = registerSchema.parse(req.body);
    const r = (role as string) || 'PATIENT';
    // only patient can self-register; doctor via admin, but allow for testing
    const hashed = await bcrypt.hash(password, 10);
    let user: any;
    if (isMockMode()){
      const store = getMockStore();
      if (store.users.find(u=>u.email===email)) return res.status(409).json({ success:false, error:'Email exists' });
      user = { id: 'u_'+Date.now()+'_'+Math.random().toString(36).slice(2,5), email, password: hashed, name, role: r, createdAt: new Date() };
      store.users.push(user);
    } else {
      const prisma = getPrisma();
      const exists = await prisma.user.findUnique({ where:{ email } });
      if (exists) return res.status(409).json({ success:false, error:'Email exists' });
      user = await prisma.user.create({ data: { email, password: hashed, name, role: r as any } });
    }
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as any);
    logger.info({ email }, 'User registered');
    res.status(201).json({ success:true, data:{ user:{ id:user.id, email:user.email, name:user.name, role:user.role }, token } });
  } catch(e){ next(e); }
});

router.post('/login', async (req, res, next)=>{
  try {
    const { email, password } = loginSchema.parse(req.body);
    let user: any;
    if (isMockMode()){
      const store = getMockStore();
      user = store.users.find(u=>u.email===email);
    } else {
      user = await getPrisma().user.findUnique({ where:{ email } });
    }
    if (!user) return res.status(401).json({ success:false, error:'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ success:false, error:'Invalid credentials' });
    const token = jwt.sign({ id:user.id, email:user.email, role:user.role, name:user.name }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN } as any);
    res.json({ success:true, data:{ user:{ id:user.id, email:user.email, name:user.name, role:user.role }, token } });
  } catch(e){ next(e); }
});

router.get('/me', authenticate, async (req: AuthRequest, res)=>{
  res.json({ success:true, data:{ user:req.user } });
});

export default router;

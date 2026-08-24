import bcrypt from 'bcryptjs';
import { isMockMode, getMockStore, getPrisma } from './config/prisma';
import { logger } from './config/logger';

const workingHoursDefault = {
  monday: { start:"09:00", end:"17:00", enabled:true },
  tuesday: { start:"09:00", end:"17:00", enabled:true },
  wednesday: { start:"09:00", end:"17:00", enabled:true },
  thursday: { start:"09:00", end:"17:00", enabled:true },
  friday: { start:"09:00", end:"17:00", enabled:true },
  saturday: { start:"09:00", end:"13:00", enabled:true },
  sunday: { start:"09:00", end:"13:00", enabled:false },
};

export async function seedIfNeeded(){
  if (isMockMode()){
    const store=getMockStore();
    if (store.users.length>0) { logger.info('Mock DB already seeded'); return; }
    const adminPass=await bcrypt.hash('admin123',10);
    const docPass=await bcrypt.hash('doctor123',10);
    const patPass=await bcrypt.hash('patient123',10);
    const admin={ id:'u_admin', email:'admin@health.local', password:adminPass, name:'Admin', role:'ADMIN', createdAt:new Date() };
    const pat1={ id:'u_pat1', email:'patient@health.local', password:patPass, name:'John Patient', role:'PATIENT', createdAt:new Date() };
    const pat2={ id:'u_pat2', email:'patient2@health.local', password:patPass, name:'Jane Patient', role:'PATIENT', createdAt:new Date() };
    const docU1={ id:'u_doc1', email:'dr.smith@health.local', password:docPass, name:'Dr. Smith', role:'DOCTOR', createdAt:new Date() };
    const docU2={ id:'u_doc2', email:'dr.jones@health.local', password:docPass, name:'Dr. Jones', role:'DOCTOR', createdAt:new Date() };
    const docU3={ id:'u_doc3', email:'dr.lee@health.local', password:docPass, name:'Dr. Lee', role:'DOCTOR', createdAt:new Date() };
    store.users.push(admin, pat1, pat2, docU1, docU2, docU3);
    store.doctorProfiles.push(
      { id:'d1', userId:docU1.id, specialisation:'Cardiology', workingHours:workingHoursDefault, slotDurationMinutes:30, consultationFee:500, createdAt:new Date() },
      { id:'d2', userId:docU2.id, specialisation:'Dermatology', workingHours:workingHoursDefault, slotDurationMinutes:20, consultationFee:400, createdAt:new Date() },
      { id:'d3', userId:docU3.id, specialisation:'General Medicine', workingHours:workingHoursDefault, slotDurationMinutes:30, consultationFee:300, createdAt:new Date() },
    );
    logger.info('Mock DB seeded: admin/admin123, patient/patient123, doctors doctor123');
  } else {
    const prisma=getPrisma();
    const count=await prisma.user.count();
    if (count>0) { logger.info('DB already seeded'); return; }
    const adminPass=await bcrypt.hash('admin123',10);
    const docPass=await bcrypt.hash('doctor123',10);
    const patPass=await bcrypt.hash('patient123',10);
    const admin=await prisma.user.create({ data:{ email:'admin@health.local', password:adminPass, name:'Admin', role:'ADMIN' as any } });
    const pat1=await prisma.user.create({ data:{ email:'patient@health.local', password:patPass, name:'John Patient', role:'PATIENT' as any } });
    const docU1=await prisma.user.create({ data:{ email:'dr.smith@health.local', password:docPass, name:'Dr. Smith', role:'DOCTOR' as any } });
    await prisma.doctorProfile.create({ data:{ userId:docU1.id, specialisation:'Cardiology', workingHours:workingHoursDefault as any, slotDurationMinutes:30, consultationFee:500 } });
    const docU2=await prisma.user.create({ data:{ email:'dr.jones@health.local', password:docPass, name:'Dr. Jones', role:'DOCTOR' as any } });
    await prisma.doctorProfile.create({ data:{ userId:docU2.id, specialisation:'Dermatology', workingHours:workingHoursDefault as any, slotDurationMinutes:20, consultationFee:400 } });
    logger.info('Postgres seeded');
  }
}

// allow direct run
if (require.main===module){
  seedIfNeeded().then(()=>{ console.log('seed done'); process.exit(0); }).catch(e=>{ console.error(e); process.exit(1); });
}

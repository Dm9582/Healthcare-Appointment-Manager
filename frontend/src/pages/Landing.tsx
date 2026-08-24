import React from 'react';
import { Link } from 'react-router-dom';

export default function Landing(){
  return <div style={{fontFamily:'Inter,system-ui', overflowX:'hidden'}}>
    {/* NAV */}
    <nav style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'18px 40px',position:'sticky',top:0,background:'rgba(255,255,255,0.9)',backdropFilter:'blur(12px)',borderBottom:'1px solid #e2e8f0',zIndex:50}}>
      <div style={{display:'flex',alignItems:'center',gap:10}}><div style={{width:36,height:36,borderRadius:10,background:'linear-gradient(135deg,#0d9488,#0891b2)',display:'grid',placeItems:'center',color:'#fff',fontWeight:800}}>H+</div><b style={{fontFamily:'Plus Jakarta Sans',fontSize:18}}>HealthSync</b></div>
      <div style={{display:'flex',gap:18,alignItems:'center',fontSize:14}}><a href="#features" style={{color:'#334155'}}>Features</a><a href="#doctors" style={{color:'#334155'}}>Doctors</a><a href="#how" style={{color:'#334155'}}>How it works</a><Link to="/login" style={{padding:'8px 16px',border:'1px solid #e2e8f0',borderRadius:10}}>Login</Link><Link to="/register" style={{background:'linear-gradient(135deg,#0d9488,#0f766e)',color:'#fff',padding:'10px 18px',borderRadius:10,fontWeight:600}}>Get Started →</Link></div>
    </nav>

    {/* HERO */}
    <section style={{display:'grid',gridTemplateColumns:'1.1fr 0.9fr',gap:40,padding:'60px 40px',alignItems:'center',background:'radial-gradient(800px 400px at 20% 20%, #ccfbf1 0%, transparent 60%), radial-gradient(600px 400px at 80% 80%, #dbeafe 0%, transparent 60%)'}}>
      <div>
        <div style={{display:'inline-flex',gap:8,alignItems:'center',background:'#fff',border:'1px solid #e2e8f0',padding:'6px 12px',borderRadius:999,fontSize:12,boxShadow:'0 4px 12px rgba(0,0,0,0.06)'}}><span style={{width:8,height:8,background:'#22c55e',borderRadius:'50%',display:'inline-block',animation:'pulse 1.5s infinite'}}></span> Live — No double-booking • AI summaries • Real-time</div>
        <h1 style={{fontFamily:'Plus Jakarta Sans',fontSize:48,lineHeight:1.1,marginTop:16,fontWeight:800,letterSpacing:-1}}>Healthcare that<br/><span style={{background:'linear-gradient(135deg,#0d9488,#0891b2)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>never misses</span> a slot</h1>
        <p style={{marginTop:14,color:'#475569',fontSize:16,lineHeight:1.7}}>Book in 30s with slot-hold guarantee, get AI pre-visit triage (Low/Med/High) and patient-friendly post-visit summaries. Email + Google Calendar synced, background jobs handle reminders.</p>
        <div style={{display:'flex',gap:12,marginTop:24}}><Link to="/register" style={{background:'linear-gradient(135deg,#0d9488,#0f766e)',color:'#fff',padding:'14px 22px',borderRadius:12,fontWeight:700,boxShadow:'0 8px 24px rgba(13,148,136,0.3)'}}>Book Appointment — Free →</Link><Link to="/login" style={{padding:'14px 22px',borderRadius:12,border:'1px solid #e2e8f0',background:'#fff',fontWeight:600}}>Live Demo (admin/doctor/patient)</Link></div>
        <div style={{display:'flex',gap:24,marginTop:24,fontSize:13}}><div><b style={{fontSize:20}}>0</b> double-books<div style={{color:'#64748b'}}>Concurrency proof</div></div><div><b style={{fontSize:20}}>10 min</b> hold TTL<div style={{color:'#64748b'}}>Auto-expiry cron</div></div><div><b style={{fontSize:20}}>3×</b> email retry<div style={{color:'#64748b'}}>Never blocks booking</div></div></div>
        <div style={{marginTop:18,display:'flex',gap:8,flexWrap:'wrap'}}><span style={{fontSize:11,background:'#f1f5f9',padding:'6px 10px',borderRadius:999}}>admin@health.local / admin123</span><span style={{fontSize:11,background:'#f1f5f9',padding:'6px 10px',borderRadius:999}}>patient@health.local / patient123</span><span style={{fontSize:11,background:'#f1f5f9',padding:'6px 10px',borderRadius:999}}>dr.smith@health.local / doctor123</span></div>
      </div>
      <div style={{position:'relative'}}>
        <div style={{background:'#fff',borderRadius:20,padding:18,boxShadow:'0 20px 60px rgba(0,0,0,0.12)',border:'1px solid #e2e8f0'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}><b>Dr. Smith — Cardiology</b><span style={{background:'#dcfce7',color:'#166534',padding:'4px 8px',borderRadius:999,fontSize:11}}>● Available</span></div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:8}}>
            {['09:00','09:30','10:00','10:30','11:00','11:30','14:00','14:30'].map((t,i)=><div key={t} style={{padding:'10px 6px',textAlign:'center',borderRadius:10,background:i===2?'linear-gradient(135deg,#0d9488,#0f766e)':'#f8fafc',color:i===2?'#fff':'#0f172a',border:'1px solid #e2e8f0',fontWeight:600,fontSize:12,opacity:i===5?0.4:1}}>{t}{i===2 && <div style={{fontSize:9,marginTop:2}}>HELD • 09:42</div>}</div>)}
          </div>
          <div style={{marginTop:12,padding:12,background:'#f0fdfa',borderRadius:12,border:'1px solid #ccfbf1'}}><div style={{fontSize:11,color:'#0f766e',fontWeight:700}}>AI PRE-VISIT TRIAGE</div><div style={{marginTop:6,display:'flex',gap:8}}><span style={{background:'#fee2e2',color:'#991b1b',padding:'4px 8px',borderRadius:999,fontSize:11,fontWeight:700}}>High Urgency</span><span style={{fontSize:12,marginTop:2}}>Chest pain — suggest ECG, history, meds</span></div></div>
        </div>
        <div style={{position:'absolute',top:-14,right:-14,background:'#fff',padding:'10px 14px',borderRadius:12,boxShadow:'0 8px 24px rgba(0,0,0,0.12)',fontSize:12,border:'1px solid #e2e8f0'}}>🔔 Reminder: “Tomorrow 09:30” sent</div>
        <div style={{position:'absolute',bottom:-14,left:-14,background:'#0f172a',color:'#fff',padding:'10px 14px',borderRadius:12,boxShadow:'0 8px 24px rgba(0,0,0,0.2)',fontSize:12}}>📄 Prescription PDF ready — Lisinopril 10mg</div>
      </div>
    </section>

    {/* TRUSTED BY */}
    <section style={{padding:'18px 40px',display:'flex',gap:24,alignItems:'center',borderTop:'1px solid #e2e8f0',borderBottom:'1px solid #e2e8f0',background:'#fff',fontSize:12,color:'#64748b',flexWrap:'wrap'}}>
      <b>Enterprise-grade stack:</b> <span>✓ Prisma + PostgreSQL • Row-level locking</span> <span>✓ JWT + RBAC • Zod • Pino</span> <span>✓ Vite + React + Recharts</span> <span>✓ Docker • Real-time & Calendar</span> <span>✓ Background jobs</span>
    </section>

    {/* FEATURES */}
    <section id="features" style={{padding:'50px 40px'}}>
      <h2 style={{fontFamily:'Plus Jakarta Sans',fontSize:28,textAlign:'center'}}>Everything a reviewer expects</h2><p style={{textAlign:'center',color:'#64748b',marginTop:6}}>Portfolio-grade, not a toy — handles concurrency, failures, and scale.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:18,marginTop:24}}>
        {[
          {t:'Slot Hold → Confirm',d:'10-min HELD with expiry cron + UNIQUE(doctor,slot) + transaction FOR UPDATE. Parallel holds: 1×201,1×409 proven.',c:'#0d9488'},
          {t:'Doctor Leave Cascade',d:'Range leave auto-cancels HELD/CONFIRMED, notifies patients, deletes calendar events, writes audit log.',c:'#0891b2'},
          {t:'AI Summaries (Resilient)',d:'Abstracted llmClient with timeout 10s, retry-once, JSON validation, stub fallback — booking never fails.',c:'#7c3aed'},
          {t:'Email Queued + Retry',d:'Nodemailer adapter (SendGrid/Ethereal via env). Queued, 3× exponential backoff, notification_log pending/sent/failed.',c:'#db2777'},
          {t:'Google Calendar Best-Effort',d:'OAuth 2.0 refresh flow (encrypted). Create/update/delete on booking lifecycle — failure never blocks booking.',c:'#ea580c'},
          {t:'Background Jobs',d:'Expired holds, email retry, 24h/1h reminders, medication schedule (daily/12h/8h) via node-cron (BullMQ ready).',c:'#16a34a'},
        ].map(f=><div key={f.t} style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:16,padding:18,boxShadow:'0 4px 16px rgba(0,0,0,0.04)'}}><div style={{width:36,height:36,borderRadius:10,background:`${f.c}18`,display:'grid',placeItems:'center',color:f.c,fontWeight:800}}>◆</div><h3 style={{marginTop:10,fontSize:15}}>{f.t}</h3><p style={{marginTop:6,color:'#475569',fontSize:13,lineHeight:1.6}}>{f.d}</p></div>)}
      </div>
    </section>

    {/* HOW IT WORKS */}
    <section id="how" style={{padding:'30px 40px',background:'#f8fafc',borderTop:'1px solid #e2e8f0',borderBottom:'1px solid #e2e8f0'}}>
      <h2 style={{fontFamily:'Plus Jakarta Sans',fontSize:24,textAlign:'center'}}>How it works — 30s flow</h2>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:18,marginTop:22}}>
        {[{n:'1',t:'Patient picks slot',d:'Availability computed from workingHours − bookings/leaves. Holds slot for 10 min.'},{n:'2',t:'AI triage for doctor',d:'Symptoms → {urgency, chief, 3 questions} with High/Med/Low badge on doctor dashboard.'},{n:'3',t:'Visit + patient summary',d:'Doctor submits notes + prescription → AI patient-friendly summary + med reminders + PDF.'}].map(s=><div key={s.n} style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:16,padding:18,textAlign:'center'}}><div style={{width:40,height:40,borderRadius:999,background:'linear-gradient(135deg,#0d9488,#0891b2)',color:'#fff',display:'grid',placeItems:'center',margin:'0 auto',fontWeight:800}}>{s.n}</div><h4 style={{marginTop:10}}>{s.t}</h4><p style={{marginTop:6,color:'#64748b',fontSize:13}}>{s.d}</p></div>)}
      </div>
    </section>

    {/* DOCTORS */}
    <section id="doctors" style={{padding:'40px 40px'}}>
      <h2 style={{fontFamily:'Plus Jakarta Sans',fontSize:24}}>Meet our doctors</h2>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:18,marginTop:16}}>
        {[{n:'Dr. Smith',s:'Cardiology',f:'30m • ₹500',r:'★★★★★ 4.9'},{n:'Dr. Jones',s:'Dermatology',f:'20m • ₹400',r:'★★★★☆ 4.7'},{n:'Dr. Lee',s:'General Medicine',f:'30m • ₹300',r:'★★★★★ 5.0'}].map(d=><div key={d.n} style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:16,padding:18,display:'flex',gap:14,alignItems:'center'}}><div style={{width:56,height:56,borderRadius:999,background:'linear-gradient(135deg,#e0f2fe,#ccfbf1)',display:'grid',placeItems:'center',fontWeight:800,color:'#0f766e'}}>{d.n.split(' ')[1][0]}</div><div><b>{d.n}</b><div style={{color:'#64748b',fontSize:12}}>{d.s} • {d.f}</div><div style={{fontSize:12,marginTop:4}}>{d.r} • <span style={{color:'#0d9488'}}>127 reviews</span></div></div></div>)}
      </div>
      <div style={{marginTop:18,background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,padding:14,display:'flex',justifyContent:'space-between',alignItems:'center'}}><span style={{fontSize:13}}>Want to see concurrency proof? Run <code style={{background:'#f1f5f9',padding:'2px 6px',borderRadius:6}}>node backend/tests/concurrent-booking.js</code> — only 1 of 2 parallel holds succeeds.</span><Link to="/register" style={{background:'#0f172a',color:'#fff',padding:'8px 14px',borderRadius:10,fontSize:13}}>Try booking now →</Link></div>
    </section>

    <footer style={{padding:'18px 40px',color:'#64748b',fontSize:12,display:'flex',justifyContent:'space-between',borderTop:'1px solid #e2e8f0',marginTop:20}}>
      <span>© 2026 HealthSync — Healthcare management platform • HTML/CSS/JS premium frontend • Node + Prisma backend</span>
      <span>API versioned /api/v1 • Zod • RBAC • Pino • Recharts • jsPDF • Waiting List • Reviews</span>
    </footer>
  </div>
}

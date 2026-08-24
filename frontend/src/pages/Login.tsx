import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
export default function Login(){
  const { login }=useAuth();
  const nav=useNavigate();
  const [email,setEmail]=useState('patient@health.local');
  const [password,setPassword]=useState('patient123');
  const [err,setErr]=useState('');
  const [loading,setLoading]=useState(false);
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault(); setLoading(true); setErr('');
    try{ await login(email,password); nav('/dashboard'); }catch(e:any){ setErr(e.response?.data?.error||e.message); } finally{ setLoading(false); }
  };
  return <div style={{minHeight:'100vh',display:'grid',gridTemplateColumns:'1fr 1fr',background:'radial-gradient(600px 400px at 10% 10%, #ccfbf1, transparent 60%), radial-gradient(600px 400px at 90% 90%, #dbeafe, transparent 60%), #f8fafc'}}>
    <div style={{padding:'40px 50px',display:'flex',flexDirection:'column',justifyContent:'center',background:'linear-gradient(135deg,#0f172a 0%,#1e293b 100%)',color:'#fff',position:'relative',overflow:'hidden'}}>
      <div style={{position:'absolute',top:-60,right:-60,width:300,height:300,background:'rgba(13,148,136,0.2)',borderRadius:'50%',filter:'blur(40px)'}}></div>
      <div><div style={{display:'flex',gap:10,alignItems:'center'}}><div style={{width:36,height:36,borderRadius:10,background:'linear-gradient(135deg,#0d9488,#0891b2)',display:'grid',placeItems:'center',fontWeight:800}}>H+</div><b>HealthSync</b></div>
      <h1 style={{fontFamily:'Plus Jakarta Sans',fontSize:32,marginTop:24,lineHeight:1.2}}>Where placement<br/>grade meets<br/><span style={{color:'#2dd4bf'}}>healthcare</span></h1>
      <p style={{marginTop:12,opacity:0.8,lineHeight:1.6,fontSize:14}}>Portfolio-grade: concurrency-safe booking, AI triage, email queue with retry, Google Calendar — built to be shortlisted.</p>
      <div style={{marginTop:18,display:'grid',gap:10,fontSize:13}}>
        <div style={{display:'flex',gap:8,alignItems:'center'}}><span style={{width:24,height:24,borderRadius:999,background:'rgba(45,212,191,0.2)',display:'grid',placeItems:'center'}}>✓</span> No double-booking — UNIQUE(doctor,slot) + FOR UPDATE</div>
        <div style={{display:'flex',gap:8,alignItems:'center'}}><span style={{width:24,height:24,borderRadius:999,background:'rgba(45,212,191,0.2)',display:'grid',placeItems:'center'}}>✓</span> AI summaries — resilient with fallback, never blocks booking</div>
        <div style={{display:'flex',gap:8,alignItems:'center'}}><span style={{width:24,height:24,borderRadius:999,background:'rgba(45,212,191,0.2)',display:'grid',placeItems:'center'}}>✓</span> Live dashboard — Recharts, waiting list, PDF prescriptions</div>
      </div>
      <div style={{marginTop:22,padding:12,background:'rgba(255,255,255,0.08)',border:'1px solid rgba(255,255,255,0.15)',borderRadius:12,fontSize:11}}>
        <b>Demo accounts (click to fill):</b>
        <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}}>
          <button onClick={()=>{setEmail('admin@health.local');setPassword('admin123')}} style={{background:'#fff',color:'#0f172a',padding:'6px 10px',borderRadius:999,border:'none',fontSize:11,cursor:'pointer'}}>Admin</button>
          <button onClick={()=>{setEmail('patient@health.local');setPassword('patient123')}} style={{background:'#fff',color:'#0f172a',padding:'6px 10px',borderRadius:999,border:'none',fontSize:11,cursor:'pointer'}}>Patient</button>
          <button onClick={()=>{setEmail('dr.smith@health.local');setPassword('doctor123')}} style={{background:'#fff',color:'#0f172a',padding:'6px 10px',borderRadius:999,border:'none',fontSize:11,cursor:'pointer'}}>Doctor</button>
        </div>
      </div>
      </div>
    </div>
    <div style={{display:'grid',placeItems:'center',padding:40}}>
      <div className="card" style={{width:'100%',maxWidth:420,animation:'slideIn 0.4s ease'}}>
        <h2 style={{fontFamily:'Plus Jakarta Sans',fontSize:22}}>Welcome back</h2><p style={{color:'#64748b',fontSize:13,marginTop:6}}>Sign in to your portal — patient / doctor / admin</p>
        <form onSubmit={submit} style={{marginTop:18}}>
          <label style={{fontSize:13,fontWeight:600}}>Email<input className="input" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@health.local" /></label>
          <label style={{marginTop:12,display:'block',fontSize:13,fontWeight:600}}>Password<input className="input" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" /></label>
          {err && <p style={{color:'#ef4444',marginTop:10,fontSize:13,background:'#fee2e2',padding:'8px 10px',borderRadius:8}}>{err}</p>}
          <button className="btn" style={{marginTop:16,width:'100%',padding:12}} type="submit" disabled={loading}>{loading?'Signing in…':'Sign in →'}</button>
        </form>
        <p style={{marginTop:14,fontSize:13,textAlign:'center'}}>No account? <Link to="/register" style={{color:'#0d9488',fontWeight:600}}>Create patient account</Link></p>
        <p style={{marginTop:10,fontSize:11,textAlign:'center',color:'#94a3b8'}}><Link to="/">← Back to landing</Link> • HTML/CSS/JS premium frontend</p>
      </div>
    </div>
  </div>
}

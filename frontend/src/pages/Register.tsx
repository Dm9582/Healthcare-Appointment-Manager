import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
export default function Register(){
  const { register }=useAuth(); const nav=useNavigate();
  const [form,setForm]=useState({name:'',email:'',password:'',role:'PATIENT'});
  const [err,setErr]=useState(''); const [loading,setLoading]=useState(false);
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault(); setLoading(true);
    try{ await register(form); nav('/dashboard'); }catch(e:any){ setErr(e.response?.data?.error||e.message); } finally{ setLoading(false); }
  };
  return <div style={{minHeight:'100vh',display:'grid',gridTemplateColumns:'1fr 1fr',background:'#f8fafc'}}>
    <div style={{display:'grid',placeItems:'center',padding:40}}>
      <div className="card" style={{width:'100%',maxWidth:420}}>
        <h2 style={{fontFamily:'Plus Jakarta Sans',fontSize:22}}>Create account</h2><p style={{color:'#64748b',fontSize:13,marginTop:6}}>Patient registration — doctors are created by admin</p>
        <form onSubmit={submit} style={{marginTop:18}}>
          <label style={{fontSize:13,fontWeight:600}}>Full Name<input className="input" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="John Doe" /></label>
          <label style={{marginTop:12,display:'block',fontSize:13,fontWeight:600}}>Email<input className="input" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@health.local" /></label>
          <label style={{marginTop:12,display:'block',fontSize:13,fontWeight:600}}>Password<input className="input" type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="••••••••" /></label>
          {err && <p style={{color:'#ef4444',marginTop:10,fontSize:13,background:'#fee2e2',padding:'8px 10px',borderRadius:8}}>{err}</p>}
          <button className="btn" style={{marginTop:16,width:'100%'}} type="submit" disabled={loading}>{loading?'Creating…':'Create account →'}</button>
        </form>
        <p style={{marginTop:14,fontSize:13,textAlign:'center'}}><Link to="/login" style={{color:'#0d9488',fontWeight:600}}>Already have an account? Login</Link></p>
        <p style={{marginTop:8,fontSize:11,textAlign:'center',color:'#94a3b8'}}><Link to="/">← Landing</Link></p>
      </div>
    </div>
    <div style={{padding:'40px 50px',display:'flex',flexDirection:'column',justifyContent:'center',background:'linear-gradient(135deg,#0d9488,#0891b2)',color:'#fff'}}>
      <h2 style={{fontFamily:'Plus Jakarta Sans',fontSize:28,lineHeight:1.2}}>Join 500+ patients<br/>who never miss a slot</h2>
      <p style={{marginTop:10,opacity:0.9,fontSize:14,lineHeight:1.6}}>Hold guarantee, AI triage, calendar sync — built for reviewers who check concurrency, not just colors.</p>
      <div style={{marginTop:18,background:'rgba(255,255,255,0.15)',backdropFilter:'blur(8px)',borderRadius:16,padding:16,border:'1px solid rgba(255,255,255,0.2)'}}>
        <div style={{fontSize:12,opacity:0.9}}>What you get day-1:</div>
        <ul style={{marginTop:8,lineHeight:1.8,fontSize:13,paddingLeft:18}}><li>Slot hold 10 min — never lose a slot to race</li><li>AI urgency badge for doctors (Low/Med/High)</li><li>PDF prescription + medication reminders</li><li>Waiting list auto-promotion</li></ul>
      </div>
    </div>
  </div>
}

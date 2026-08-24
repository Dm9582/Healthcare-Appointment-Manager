import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';

export default function AdminDashboard(){
  const {user,logout}=useAuth();
  const [doctors,setDoctors]=useState<any[]>([]);
  const [appts,setAppts]=useState<any[]>([]);
  const [stats,setStats]=useState<any>(null);
  const [notifs,setNotifs]=useState<any[]>([]);
  const [reviews,setReviews]=useState<any[]>([]);
  const [theme,setTheme]=useState(localStorage.getItem('theme')||'light');
  const [form,setForm]=useState({name:'',email:'',password:'',specialisation:'General Medicine',slotDurationMinutes:30,consultationFee:300,workingHours: {monday:{start:"09:00",end:"17:00",enabled:true},tuesday:{start:"09:00",end:"17:00",enabled:true},wednesday:{start:"09:00",end:"17:00",enabled:true},thursday:{start:"09:00",end:"17:00",enabled:true},friday:{start:"09:00",end:"17:00",enabled:true},saturday:{start:"09:00",end:"13:00",enabled:true},sunday:{start:"09:00",end:"13:00",enabled:false}} as any});
  const [leaveForm,setLeaveForm]=useState({doctorId:'',startDate:'',endDate:'',reason:''});
  const [filter,setFilter]=useState({doctor:'',date:'',status:''});
  useEffect(()=>{ document.documentElement.setAttribute('data-theme', theme); localStorage.setItem('theme', theme); },[theme]);
  const load=async()=>{
    const d=await api.get('/api/v1/doctors'); setDoctors(d.data.data);
    const a=await api.get('/api/v1/admin/appointments'); setAppts(a.data.data);
    const s=await api.get('/api/v1/admin/stats'); setStats(s.data.data);
    const n=await api.get('/api/v1/admin/notifications'); setNotifs(n.data.data);
    try{ const r=await api.get('/api/v1/reviews'); setReviews(r.data.data); }catch{}
    if(d.data.data[0] && !leaveForm.doctorId) setLeaveForm(f=>({...f,doctorId:d.data.data[0].id}));
  };
  useEffect(()=>{load();},[]);
  const createDoctor=async()=>{ await api.post('/api/v1/doctors', {...form, workingHours: form.workingHours}); load(); };
  const deleteDoctor=async(id:string)=>{ if(!confirm('Delete doctor?')) return; await api.delete(`/api/v1/doctors/${id}`); load(); };
  const createLeave=async()=>{ await api.post('/api/v1/doctor-leaves', leaveForm); alert('Leave created'); load(); };
  const filtered=appts.filter(a=>{
    if(filter.doctor && a.doctorId!==filter.doctor) return false;
    if(filter.status && a.status!==filter.status) return false;
    if(filter.date && new Date(a.slotStart).toISOString().slice(0,10)!==filter.date) return false;
    return true;
  });
  const statusData=[
    { name:'Confirmed', value: appts.filter(a=>a.status==='CONFIRMED').length, color:'#0d9488' },
    { name:'Held', value: appts.filter(a=>a.status==='HELD').length, color:'#f59e0b' },
    { name:'Completed', value: appts.filter(a=>a.status==='COMPLETED').length, color:'#0891b2' },
    { name:'Cancelled', value: appts.filter(a=>a.status==='CANCELLED').length, color:'#ef4444' },
  ];
  const urgencyData=[
    { name:'Low', count: appts.filter(a=>a.symptomForm?.urgencyLevel==='Low').length },
    { name:'Medium', count: appts.filter(a=>a.symptomForm?.urgencyLevel==='Medium').length },
    { name:'High', count: appts.filter(a=>a.symptomForm?.urgencyLevel==='High').length },
  ];
  const revenue = doctors.reduce((s,d)=> s + (d.consultationFee||300)* appts.filter(a=>a.doctorId===d.id && a.status==='CONFIRMED').length,0);
  return <div className="container" data-theme={theme}>
    <div className="hero animate-in" style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
      <div><h1 style={{fontFamily:'Plus Jakarta Sans',fontSize:28}}>Admin Command Center</h1><p style={{opacity:0.9,marginTop:6}}>Monitor appointments, revenue & system health — {user?.name}</p></div>
      <div style={{display:'flex',gap:8}}>
        <button className="btn-ghost btn" onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?'🌙 Dark':'☀️ Light'}</button>
        <button className="btn-secondary btn" onClick={logout}>Logout</button>
      </div>
    </div>

    {stats && <div className="grid grid-4">
      <div className="card stat-card"><h4 style={{color:'var(--muted)',fontSize:12}}>Total Doctors</h4><div style={{fontSize:28,fontWeight:800}}>{stats.doctors}</div><div style={{fontSize:12,color:'var(--primary)'}}>↗ Specialists active</div></div>
      <div className="card stat-card"><h4 style={{color:'var(--muted)',fontSize:12}}>Appointments</h4><div style={{fontSize:28,fontWeight:800}}>{stats.appointments}</div><div style={{fontSize:12,color:'var(--primary)'}}>{statusData.find(s=>s.name==='Confirmed')?.value} confirmed</div></div>
      <div className="card stat-card"><h4 style={{color:'var(--muted)',fontSize:12}}>Revenue (est.)</h4><div style={{fontSize:28,fontWeight:800}}>₹{revenue.toLocaleString()}</div><div style={{fontSize:12,color:'var(--primary)'}}>Avg ₹{doctors[0]?.consultationFee||300}/visit</div></div>
      <div className="card stat-card"><h4 style={{color:'var(--muted)',fontSize:12}}>Notifications Failed</h4><div style={{fontSize:28,fontWeight:800,color:'#ef4444'}}>{stats.notificationsFailed||0}</div><div style={{fontSize:12}}>Pending: {stats.notificationsPending||0}</div></div>
    </div>}

    <div className="grid grid-2">
      <div className="card"><h3>Appointments by Status</h3>
        <div style={{height:220}}><ResponsiveContainer width="100%" height="100%"><BarChart data={statusData}><XAxis dataKey="name"/><YAxis/><Tooltip/><Bar dataKey="value" radius={[8,8,0,0]}>{statusData.map((e,i)=><Cell key={i} fill={e.color}/>)}</Bar></BarChart></ResponsiveContainer></div>
      </div>
      <div className="card"><h3>Urgency Distribution</h3>
        <div style={{height:220}}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={urgencyData} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>{urgencyData.map((e,i)=><Cell key={i} fill={['#22c55e','#eab308','#ef4444'][i]}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div>
      </div>
    </div>

    <div className="grid grid-2">
      <div className="card">
        <h3>✨ Create Doctor</h3>
        <input className="input" placeholder="Name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} />
        <input className="input" placeholder="Email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} />
        <input className="input" placeholder="Password" type="password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} />
        <input className="input" placeholder="Specialisation" value={form.specialisation} onChange={e=>setForm({...form,specialisation:e.target.value})} />
        <div className="grid grid-2" style={{marginTop:8}}><label>Slot (min)<input className="input" type="number" value={form.slotDurationMinutes} onChange={e=>setForm({...form,slotDurationMinutes: parseInt(e.target.value)||30})} /></label><label>Fee ₹<input className="input" type="number" value={form.consultationFee} onChange={e=>setForm({...form,consultationFee: parseInt(e.target.value)||300})} /></label></div>
        <button className="btn" style={{marginTop:14,width:'100%'}} onClick={createDoctor}>Create Doctor + Working Hours</button>
      </div>
      <div className="card">
        <h3>🗓️ Mark Leave</h3>
        <select className="input" value={leaveForm.doctorId} onChange={e=>setLeaveForm({...leaveForm,doctorId:e.target.value})} >
          {doctors.map(d=><option key={d.id} value={d.id}>{d.user?.name} — {d.specialisation}</option>)}
        </select>
        <div className="grid grid-2" style={{marginTop:8}}><input className="input" type="date" value={leaveForm.startDate} onChange={e=>setLeaveForm({...leaveForm,startDate:e.target.value})} /><input className="input" type="date" value={leaveForm.endDate} onChange={e=>setLeaveForm({...leaveForm,endDate:e.target.value})} /></div>
        <input className="input" placeholder="Reason" value={leaveForm.reason} onChange={e=>setLeaveForm({...leaveForm,reason:e.target.value})} />
        <button className="btn" style={{marginTop:12,width:'100%'}} onClick={createLeave}>Mark Leave & Auto-Cancel</button>
        <p style={{fontSize:11,marginTop:8,color:'var(--muted)'}}>Cancels affected bookings, notifies patients, logs audit.</p>
      </div>
    </div>
    <div className="card"><h3>Doctors ({doctors.length})</h3><table className="table"><thead><tr><th>Name</th><th>Spec</th><th>Slot</th><th>Fee</th><th>Action</th></tr></thead><tbody>{doctors.map(d=><tr key={d.id}><td><b>{d.user?.name}</b></td><td>{d.specialisation}</td><td>{d.slotDurationMinutes}m</td><td>₹{d.consultationFee}</td><td><button className="btn-secondary btn" onClick={()=>deleteDoctor(d.id)}>Delete</button></td></tr>)}</tbody></table></div>
    <div className="card"><h3>All Appointments — Filter</h3>
      <div className="grid grid-3"><select className="input" value={filter.doctor} onChange={e=>setFilter({...filter,doctor:e.target.value})}><option value="">All doctors</option>{doctors.map(d=><option key={d.id} value={d.id}>{d.user?.name}</option>)}</select><input className="input" type="date" value={filter.date} onChange={e=>setFilter({...filter,date:e.target.value})} /><select className="input" value={filter.status} onChange={e=>setFilter({...filter,status:e.target.value})}><option value="">All status</option><option>CONFIRMED</option><option>HELD</option><option>CANCELLED</option><option>COMPLETED</option></select></div>
      <table className="table" style={{marginTop:14}}><thead><tr><th>Date</th><th>Patient</th><th>Doctor</th><th>Status</th><th>Urgency</th></tr></thead><tbody>{filtered.slice(0,50).map(a=><tr key={a.id}><td>{new Date(a.slotStart).toLocaleString()}</td><td>{a.patient?.name||a.patientId.slice(0,8)}</td><td>{a.doctor?.specialisation}</td><td><span className="badge badge-low">{a.status}</span></td><td>{a.symptomForm?.urgencyLevel||'—'} {a.symptomForm?.llmStatus==='FAILED' && <span style={{color:'red'}}> • LLM failed</span>}</td></tr>)}</tbody></table>
    </div>
    <div className="grid grid-2">
      <div className="card"><h3>Notification Log</h3><table className="table"><thead><tr><th>Type</th><th>Recipient</th><th>Status</th><th>Retries</th></tr></thead><tbody>{notifs.slice(0,10).map(n=><tr key={n.id}><td style={{fontSize:12}}>{n.type}</td><td style={{fontSize:12}}>{n.recipient}</td><td><span className={`badge ${n.status==='SENT'?'badge-low':n.status==='FAILED'?'badge-high':'badge-medium'}`}>{n.status}</span></td><td>{n.retryCount}</td></tr>)}</tbody></table></div>
      <div className="card"><h3>Recent Reviews ⭐</h3>{reviews.length===0 ? <p style={{color:'var(--muted)'}}>No reviews yet — patients can rate after visit.</p> : reviews.slice(0,5).map(r=><div key={r.id} style={{padding:10,borderBottom:'1px solid var(--border)'}}><b>{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</b> — {r.comment}<div style={{fontSize:11,color:'var(--muted)'}}>{new Date(r.createdAt).toLocaleDateString()}</div></div>)}</div>
    </div>
  </div>
}

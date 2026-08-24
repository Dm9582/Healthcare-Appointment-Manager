import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import jsPDF from 'jspdf';

export default function PatientDashboard(){
  const { user, logout }=useAuth();
  const [doctors,setDoctors]=useState<any[]>([]);
  const [selectedDoctor,setSelectedDoctor]=useState<any>(null);
  const [date,setDate]=useState(new Date().toISOString().slice(0,10));
  const [slots,setSlots]=useState<any[]>([]);
  const [selectedSlot,setSelectedSlot]=useState<any>(null);
  const [symptoms,setSymptoms]=useState({ rawSymptoms:'', duration:'', severity:'', existingConditions:'' });
  const [holdId,setHoldId]=useState<string|null>(null);
  const [appointments,setAppointments]=useState<any[]>([]);
  const [msg,setMsg]=useState('');
  const [reviews,setReviews]=useState<any>({});
  const [waitingMsg,setWaitingMsg]=useState('');
  const [theme,setTheme]=useState(localStorage.getItem('theme')||'light');
  useEffect(()=>{ document.documentElement.setAttribute('data-theme',theme); localStorage.setItem('theme',theme); },[theme]);

  const loadDoctors=async()=>{
    const res=await api.get('/api/v1/doctors'); setDoctors(res.data.data);
    if(res.data.data[0]) { setSelectedDoctor(res.data.data[0]); loadReviews(res.data.data[0].id); }
  };
  const loadReviews=async(doctorId:string)=>{
    try{ const r=await api.get(`/api/v1/reviews/doctors/${doctorId}/reviews`); setReviews((prev:any)=>({...prev,[doctorId]:r.data.data})); }catch{}
  };
  const loadSlots=async()=>{
    if(!selectedDoctor) return;
    const res=await api.get(`/api/v1/doctors/${selectedDoctor.id}/availability?date=${date}`);
    setSlots(res.data.data);
  };
  const loadAppointments=async()=>{
    const res=await api.get('/api/v1/appointments'); setAppointments(res.data.data);
  };
  useEffect(()=>{loadDoctors(); loadAppointments();},[]);
  useEffect(()=>{loadSlots();},[selectedDoctor,date]);

  const handleHold=async()=>{
    if(!selectedSlot) return;
    try{
      const res=await api.post('/api/v1/appointments/hold',{ doctorId:selectedDoctor.id, slotStart:selectedSlot.start });
      setHoldId(res.data.data.id);
      setMsg('Slot held for 10 minutes — now submit symptoms to confirm');
    }catch(e:any){ setMsg(e.response?.data?.error||e.message); }
  };
  const handleConfirm=async()=>{
    if(!holdId) return;
    try{
      const res=await api.post(`/api/v1/appointments/${holdId}/confirm`, symptoms);
      setMsg('Appointment confirmed!'); setHoldId(null); loadAppointments(); loadSlots();
    }catch(e:any){ setMsg(e.response?.data?.error||e.message); }
  };
  const handleCancel=async(id:string)=>{
    await api.post(`/api/v1/appointments/${id}/cancel`,{});
    loadAppointments();
  };
  const handleWaitingList=async()=>{
    if(!selectedDoctor) return;
    try{ await api.post('/api/v1/waiting-list',{ doctorId:selectedDoctor.id, desiredDate:date }); setWaitingMsg('Added to waiting list — you will be promoted if a slot frees!'); }catch(e:any){ setWaitingMsg(e.response?.data?.error||e.message); }
  };
  const handlePay=async(appointmentId:string)=>{
    try{ const r=await api.post('/api/v1/payments/intent',{ appointmentId }); setMsg(`Payment succeeded: ${r.data.data.id} ₹${r.data.data.amount/100}`); loadAppointments(); }catch(e:any){ setMsg(e.response?.data?.error||e.message); }
  };
  const downloadPDF=(visit:any, appt:any)=>{
    const doc=new jsPDF();
    doc.setFontSize(16); doc.text('Prescription — Healthcare Manager',10,15);
    doc.setFontSize(10); doc.text(`Patient: ${user?.name} | Date: ${new Date(appt.slotStart).toLocaleString()}`,10,22);
    doc.text(`Doctor: ${appt.doctor?.specialisation || selectedDoctor?.specialisation}`,10,28);
    doc.setFontSize(12); doc.text('Clinical Notes:',10,38); doc.setFontSize(10); doc.text(doc.splitTextToSize(visit.patientSummary||visit.clinicalNotes,180),10,44);
    if(visit.prescription){ let y=70; doc.text('Medication:',10,y); visit.prescription.forEach((m:any,i:number)=>{ y+=7; doc.text(`${i+1}. ${m.drug} — ${m.dosage}, ${m.frequency}, ${m.duration}`,10,y); }); }
    doc.save(`prescription-${appt.id}.pdf`);
  };
  const joinVideo=(id:string)=>{ window.open(`https://meet.jit.si/healthcare-${id}`,'_blank'); };
  return <div className="container">
    <div className="hero animate-in" style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
      <div><h1 style={{fontFamily:'Plus Jakarta Sans',fontSize:26}}>Welcome, {user?.name} 👋</h1><p style={{opacity:0.9}}>Book appointments, track prescriptions, join video consults</p></div>
      <div style={{display:'flex',gap:8}}><button className="btn-ghost btn" onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?'🌙':'☀️'}</button><button className="btn-secondary btn" onClick={logout}>Logout</button></div>
    </div>
    {msg && <div className="card" style={{background:'#ebf8ff'}}>{msg}</div>}
    <div className="grid grid-2">
      <div className="card">
        <h3>🔍 Search Doctors</h3>
        <select className="input" value={selectedDoctor?.id||''} onChange={e=>{const d=doctors.find(x=>x.id===e.target.value); setSelectedDoctor(d); if(d) loadReviews(d.id);}}>
          {doctors.map(d=><option key={d.id} value={d.id}>{d.user?.name||d.specialisation} — {d.specialisation} ({d.slotDurationMinutes}m) ₹{d.consultationFee} {reviews[d.id]?.avgRating ? `⭐${reviews[d.id].avgRating}`:''}</option>)}
        </select>
        {selectedDoctor && reviews[selectedDoctor.id] && <p style={{fontSize:12,marginTop:6,color:'var(--muted)'}}>⭐ {reviews[selectedDoctor.id].avgRating||'No ratings'} ({reviews[selectedDoctor.id].count} reviews)</p>}
        <label style={{marginTop:12,display:'block'}}>Date<input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)} /></label>
        <div style={{display:'flex',gap:8,marginTop:12}}><button className="btn" onClick={loadSlots}>Refresh Slots</button><button className="btn-secondary btn" onClick={handleWaitingList}>Join Waiting List</button></div>
        {waitingMsg && <p style={{fontSize:12,marginTop:6,color:'var(--primary)'}}>{waitingMsg}</p>}
        <h4 style={{marginTop:16}}>Available Slots</h4>
        <div className="slot-grid" style={{marginTop:8}}>
          {slots.map(s=><div key={s.start} className={`slot ${selectedSlot?.start===s.start?'selected':''}`} onClick={()=>setSelectedSlot(s)}>{new Date(s.start).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</div>)}
          {slots.length===0 && <p style={{opacity:0.6}}>No slots (doctor on leave or fully booked)</p>}
        </div>
        {!holdId ? <button className="btn" style={{marginTop:12}} disabled={!selectedSlot} onClick={handleHold}>Hold Slot</button>
        : <div style={{marginTop:12}} className="card">
            <h4>Symptom Form (required for confirmation)</h4>
            <textarea className="input" placeholder="Describe symptoms (free text)" rows={3} value={symptoms.rawSymptoms} onChange={e=>setSymptoms({...symptoms,rawSymptoms:e.target.value})} />
            <input className="input" placeholder="Duration (e.g. 3 days)" value={symptoms.duration} onChange={e=>setSymptoms({...symptoms,duration:e.target.value})} />
            <input className="input" placeholder="Severity (mild/moderate/severe)" value={symptoms.severity} onChange={e=>setSymptoms({...symptoms,severity:e.target.value})} />
            <input className="input" placeholder="Existing conditions" value={symptoms.existingConditions} onChange={e=>setSymptoms({...symptoms,existingConditions:e.target.value})} />
            <button className="btn" style={{marginTop:12}} onClick={handleConfirm}>Confirm Booking with Symptoms</button>
          </div>}
      </div>
      <div className="card">
        <h3>📅 My Appointments — Timeline</h3>
        <div className="timeline">
        {appointments.map(a=><div key={a.id} className="timeline-item card" style={{marginBottom:12}}>
          <div style={{display:'flex',justifyContent:'space-between'}}><b>{new Date(a.slotStart).toLocaleString()}</b><span className={`badge ${a.symptomForm?.urgencyLevel==='High'?'badge-high':a.symptomForm?.urgencyLevel==='Medium'?'badge-medium':'badge-low'}`}>{a.status} {a.symptomForm?.urgencyLevel?`• ${a.symptomForm.urgencyLevel}`:''}</span></div>
          <p style={{fontSize:13,marginTop:4}}>{a.doctor?.specialisation} — ₹{doctors.find(d=>d.id===a.doctorId)?.consultationFee||300}</p>
          <div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}}>
            {a.status!=='CANCELLED' && a.status!=='COMPLETED' && <button className="btn-secondary btn" style={{padding:'6px 10px',fontSize:12}} onClick={()=>handleCancel(a.id)}>Cancel</button>}
            {a.status==='CONFIRMED' && <><button className="btn" style={{padding:'6px 10px',fontSize:12}} onClick={()=>handlePay(a.id)}>💳 Pay Mock</button><button className="btn-secondary btn" style={{padding:'6px 10px',fontSize:12}} onClick={()=>joinVideo(a.id)}>🎥 Video</button></>}
            {a.visitNote && <><button className="btn-secondary btn" style={{padding:'6px 10px',fontSize:12}} onClick={()=>downloadPDF(a.visitNote,a)}>⬇ PDF Prescription</button></>}
          </div>
          {a.visitNote && <div style={{marginTop:10,padding:10,background:'var(--bg)',borderRadius:10}}><b>Post-Visit Summary</b><p style={{fontSize:13,marginTop:4}}>{a.visitNote.patientSummary}</p>
            {a.visitNote.prescription?.length>0 && <div style={{marginTop:8}}>{a.visitNote.prescription.map((m:any,i:number)=><span key={i} style={{display:'inline-block',margin:4,padding:'4px 8px',background:'var(--card)',border:'1px solid var(--border)',borderRadius:8,fontSize:11}}>{m.drug} {m.dosage}</span>)}</div>}
            <div style={{marginTop:8}}><input className="input" placeholder="Rate doctor 1-5 and comment (e.g. 5 Excellent)" id={`review-${a.id}`} /><button className="btn-ghost btn" style={{marginTop:6,fontSize:12}} onClick={async()=>{const el=document.getElementById(`review-${a.id}`) as HTMLInputElement; const val=el.value.split(' '); const rating=parseInt(val[0]); const comment=val.slice(1).join(' ')||'Great'; if(rating>=1&&rating<=5){ await api.post('/api/v1/reviews',{ doctorId:a.doctorId, rating, comment }); alert('Review submitted'); }}}>Submit Review ⭐</button></div>
          </div>}
        </div>)}
        {appointments.length===0 && <p style={{color:'var(--muted)'}}>No appointments yet — book your first slot!</p>}
        </div>
      </div>
    </div>
  </div>
}

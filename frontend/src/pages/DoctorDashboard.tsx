import React, { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function DoctorDashboard(){
  const {user,logout}=useAuth();
  const [appts,setAppts]=useState<any[]>([]);
  const [noteForm,setNoteForm]=useState<{[k:string]:{clinicalNotes:string, prescription:any[]}}>({});
  const [leaves,setLeaves]=useState<any[]>([]);
  const [leaveForm,setLeaveForm]=useState({startDate:'',endDate:'',reason:''});
  const load=async()=>{
    const res=await api.get('/api/v1/appointments'); setAppts(res.data.data);
    const lv=await api.get('/api/v1/doctor-leaves'); setLeaves(lv.data.data);
  };
  useEffect(()=>{load();},[]);
  const submitNote=async(id:string)=>{
    const f=noteForm[id];
    if(!f) return;
    // prescription simple: one entry
    const prescription=f.prescription||[];
    await api.post(`/api/v1/visits/${id}`,{ clinicalNotes:f.clinicalNotes, prescription });
    alert('Visit note saved, patient summary generated');
    load();
  };
  const addPrescriptionRow=(id:string)=>{
    const f=noteForm[id]||{clinicalNotes:'',prescription:[]};
    f.prescription.push({drug:'',dosage:'',frequency:'',duration:''});
    setNoteForm({...noteForm,[id]:f});
  };
  const setLeave=async()=>{
    await api.post('/api/v1/doctor-leaves',leaveForm); setLeaveForm({startDate:'',endDate:'',reason:''}); load();
  };
  return <div className="container">
    <div className="nav"><h3>Doctor Portal — {user?.name}</h3><button className="btn-secondary btn" onClick={logout}>Logout</button></div>
    <div className="card"><h3>Manage Leave</h3>
      <div className="grid grid-3"><input className="input" type="date" value={leaveForm.startDate} onChange={e=>setLeaveForm({...leaveForm,startDate:e.target.value})} />
      <input className="input" type="date" value={leaveForm.endDate} onChange={e=>setLeaveForm({...leaveForm,endDate:e.target.value})} />
      <input className="input" placeholder="Reason" value={leaveForm.reason} onChange={e=>setLeaveForm({...leaveForm,reason:e.target.value})} /></div>
      <button className="btn" style={{marginTop:12}} onClick={setLeave}>Set Leave</button>
      <p style={{fontSize:12,opacity:0.6,marginTop:8}}>Setting leave will auto-cancel affected bookings and notify patients.</p>
      {leaves.map(l=><div key={l.id} style={{fontSize:12,marginTop:4}}>{l.startDate?.slice?.(0,10) || new Date(l.startDate).toISOString().slice(0,10)} → {l.endDate?.slice?.(0,10)|| new Date(l.endDate).toISOString().slice(0,10)} {l.reason}</div>)}
    </div>
    <h3 style={{marginTop:16}}>Appointments ({appts.length})</h3>
    {appts.map(a=><div key={a.id} className="card">
      <div style={{display:'flex',justifyContent:'space-between'}}><b>{new Date(a.slotStart).toLocaleString()}</b><span className={`badge ${a.symptomForm?.urgencyLevel==='High'?'badge-high':a.symptomForm?.urgencyLevel==='Medium'?'badge-medium':'badge-low'}`}>{a.symptomForm?.urgencyLevel||'—'} urgency</span></div>
      <p style={{marginTop:8}}><b>Patient:</b> {a.patient?.name||a.patientId} | <b>Status:</b> {a.status}</p>
      {a.symptomForm && <div style={{marginTop:8,padding:12,background:'#f7fafc',borderRadius:8}}>
        <b>Pre-Visit Summary</b><br/>Chief: {a.symptomForm.structured?.chiefComplaint||a.symptomForm.rawSymptoms}<br/>Questions: {(a.symptomForm.structured?.suggestedQuestions||[]).join(' | ')}<br/>Raw: {a.symptomForm.rawSymptoms}
      </div>}
      {a.visitNote ? <div style={{marginTop:8}}><b>Visit Note:</b> {a.visitNote.clinicalNotes}<br/><b>Patient Summary:</b> {a.visitNote.patientSummary}</div>
      : a.status==='CONFIRMED' && <div style={{marginTop:12}}>
        <h4>Submit Clinical Notes + Prescription</h4>
        <textarea className="input" rows={3} placeholder="Clinical notes" value={noteForm[a.id]?.clinicalNotes||''} onChange={e=>setNoteForm({...noteForm,[a.id]:{...noteForm[a.id],clinicalNotes:e.target.value,prescription: noteForm[a.id]?.prescription||[]}})} />
        {(noteForm[a.id]?.prescription||[]).map((p:any,i:number)=><div key={i} className="grid grid-3" style={{marginTop:8}}>
          <input className="input" placeholder="Drug" value={p.drug} onChange={e=>{const f={...noteForm[a.id]}; f.prescription[i].drug=e.target.value; setNoteForm({...noteForm,[a.id]:f});}} />
          <input className="input" placeholder="Dosage" value={p.dosage} onChange={e=>{const f={...noteForm[a.id]}; f.prescription[i].dosage=e.target.value; setNoteForm({...noteForm,[a.id]:f});}} />
          <input className="input" placeholder="Frequency" value={p.frequency} onChange={e=>{const f={...noteForm[a.id]}; f.prescription[i].frequency=e.target.value; setNoteForm({...noteForm,[a.id]:f});}} />
          <input className="input" placeholder="Duration" value={p.duration} onChange={e=>{const f={...noteForm[a.id]}; f.prescription[i].duration=e.target.value; setNoteForm({...noteForm,[a.id]:f});}} />
        </div>)}
        <button className="btn-secondary btn" style={{marginTop:8}} onClick={()=>addPrescriptionRow(a.id)}>+ Add Medication</button>
        <button className="btn" style={{marginTop:8,marginLeft:8}} onClick={()=>submitNote(a.id)}>Submit Visit Note</button>
      </div>}
    </div>)}
  </div>
}

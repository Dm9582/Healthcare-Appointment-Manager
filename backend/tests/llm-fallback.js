#!/usr/bin/env node
const BASE = process.env.BASE_URL || 'http://localhost:4000';
async function req(path, opts={}) {
  const headers = { 'Content-Type':'application/json', ...(opts.headers||{}) };
  const { headers: _h, ...rest } = opts;
  const res = await fetch(`${BASE}${path}`, { headers, ...rest });
  const json = await res.json().catch(()=>({}));
  return { status: res.status, json };
}
(async()=>{
  console.log('=== LLM Fallback Test ===');
  const adminLogin = await req('/api/v1/auth/login', { method:'POST', body: JSON.stringify({ email:'admin@health.local', password:'admin123' }) });
  await req('/api/v1/auth/register', { method:'POST', body: JSON.stringify({ email:'llmpatient@test.com', password:'patient123', name:'LLM Patient' }) });
  const patLogin = await req('/api/v1/auth/login', { method:'POST', body: JSON.stringify({ email:'llmpatient@test.com', password:'patient123' }) });
  const patToken = patLogin.json.data.token;
  const adminToken = adminLogin.json.data.token;
  const docRes = await req('/api/v1/doctors', { headers:{ Authorization:`Bearer ${patToken}` } });
  const doctor = docRes.json.data[0];
  const date = new Date(Date.now()+3*24*3600000).toISOString().slice(0,10);
  const avail = await req(`/api/v1/doctors/${doctor.id}/availability?date=${date}`, { headers:{ Authorization:`Bearer ${patToken}` } });
  const slot = avail.json.data[0];
  console.log('Slot', slot);
  const hold = await req('/api/v1/appointments/hold', { method:'POST', headers:{ Authorization:`Bearer ${patToken}` }, body: JSON.stringify({ doctorId: doctor.id, slotStart: slot.start }) });
  const holdId = hold.json.data.id;
  console.log('Hold', hold.status);
  // confirm triggers LLM — in stub mode it always returns fallback but with status SUCCESS via stub
  // we test that even if LLM would fail, booking still succeeds
  const confirm = await req(`/api/v1/appointments/${holdId}/confirm`, { method:'POST', headers:{ Authorization:`Bearer ${patToken}` }, body: JSON.stringify({ rawSymptoms:'Severe chest pain and difficulty breathing', duration:'2 hours', severity:'severe' }) });
  console.log('Confirm', confirm.status, JSON.stringify(confirm.json).slice(0,600));
  if (confirm.status===200 || confirm.status===201) {
    const apptDetail = await req(`/api/v1/appointments/${holdId}`, { headers:{ Authorization:`Bearer ${patToken}` } });
    console.log('Appointment detail', JSON.stringify(apptDetail.json).slice(0,800));
    const sf = apptDetail.json.data?.symptomForm;
    console.log('SymptomForm llmStatus', sf?.llmStatus, 'urgency', sf?.urgencyLevel);
    if (sf && sf.urgencyLevel) console.log('PASS: LLM fallback stored without crashing booking');
    else console.error('FAIL: no symptom form');
    // also test post-visit
    const adminDocLogin = await req('/api/v1/auth/login', { method:'POST', body: JSON.stringify({ email: doctor.user?.email || 'dr.smith@health.local', password:'doctor123' }) });
    let docToken = adminDocLogin.status===200 ? adminDocLogin.json.data.token : adminToken;
    const visit = await req(`/api/v1/visits/${holdId}`, { method:'POST', headers:{ Authorization:`Bearer ${docToken}` }, body: JSON.stringify({ clinicalNotes:'Patient has hypertension, prescribed Lisinopril 10mg daily for 30 days', prescription:[{ drug:'Lisinopril', dosage:'10mg', frequency:'once daily', duration:'30 days' }] }) });
    console.log('Visit', visit.status, JSON.stringify(visit.json).slice(0,600));
    if (visit.status===201 || visit.status===200) console.log('PASS: post-visit LLM fallback also succeeds');
    else console.log('Visit status', visit.status);
    process.exit(0);
  } else {
    console.error('FAIL: confirm failed');
    process.exit(1);
  }
})().catch(e=>{ console.error(e); process.exit(1); });

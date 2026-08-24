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
  console.log('=== Leave-triggered Cancellation Test ===');
  // login as admin
  const adminLogin = await req('/api/v1/auth/login', { method:'POST', body: JSON.stringify({ email:'admin@health.local', password:'admin123' }) });
  if (adminLogin.status!==200) { console.error('admin login failed', adminLogin); process.exit(1); }
  const adminToken = adminLogin.json.data.token;
  // get doctors
  const docRes = await req('/api/v1/doctors', { headers:{ Authorization:`Bearer ${adminToken}` } });
  const doctor = docRes.json.data[0];
  console.log('Doctor', doctor.id);
  // login as patient and book a slot for day after tomorrow
  await req('/api/v1/auth/register', { method:'POST', body: JSON.stringify({ email:'leavepatient@test.com', password:'patient123', name:'Leave Patient' }) });
  const patLogin = await req('/api/v1/auth/login', { method:'POST', body: JSON.stringify({ email:'leavepatient@test.com', password:'patient123' }) });
  const patToken = patLogin.json.data.token;
  const dayAfter = new Date(Date.now()+2*24*3600000).toISOString().slice(0,10);
  console.log('Booking date', dayAfter);
  const avail = await req(`/api/v1/doctors/${doctor.id}/availability?date=${dayAfter}`, { headers:{ Authorization:`Bearer ${patToken}` } });
  if (!avail.json.data || avail.json.data.length===0) { console.error('no slots'); process.exit(1); }
  const slot = avail.json.data[0];
  const hold = await req('/api/v1/appointments/hold', { method:'POST', headers:{ Authorization:`Bearer ${patToken}` }, body: JSON.stringify({ doctorId: doctor.id, slotStart: slot.start }) });
  console.log('Hold', hold.status);
  if (hold.status!==201) { console.error('hold failed'); process.exit(1); }
  const holdId = hold.json.data.id;
  const confirm = await req(`/api/v1/appointments/${holdId}/confirm`, { method:'POST', headers:{ Authorization:`Bearer ${patToken}` }, body: JSON.stringify({ rawSymptoms:'Cough', duration:'1 day', severity:'mild' }) });
  console.log('Confirm', confirm.status);
  if (confirm.status!==200 && confirm.status!==201) { console.error('confirm failed'); process.exit(1); }
  console.log('Appointment confirmed, id', holdId);
  // now admin marks leave for that date
  const leave = await req('/api/v1/doctor-leaves', { method:'POST', headers:{ Authorization:`Bearer ${adminToken}` }, body: JSON.stringify({ doctorId: doctor.id, startDate: dayAfter, endDate: dayAfter, reason:'Test leave' }) });
  console.log('Leave create', leave.status, JSON.stringify(leave.json).slice(0,400));
  if (leave.status!==201) { console.error('leave failed'); process.exit(1); }
  console.log('Cancelled count', leave.json.data.cancelledCount);
  // check appointment status
  const appts = await req('/api/v1/appointments', { headers:{ Authorization:`Bearer ${patToken}` } });
  const ap = appts.json.data.find(a=>a.id===holdId);
  console.log('Appointment status after leave', ap?.status);
  if (ap?.status==='CANCELLED' && leave.json.data.cancelledCount>=1) {
    console.log('PASS: leave correctly cancelled booking and notified');
    process.exit(0);
  } else {
    console.error('FAIL: expected cancelled');
    process.exit(1);
  }
})().catch(e=>{ console.error(e); process.exit(1); });

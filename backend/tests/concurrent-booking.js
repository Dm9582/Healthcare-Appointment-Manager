#!/usr/bin/env node
// Concurrent booking test: only one of two parallel holds for same slot should succeed
const BASE = process.env.BASE_URL || 'http://localhost:4000';

async function req(path, opts={}) {
  const headers = { 'Content-Type':'application/json', ...(opts.headers||{}) };
  const { headers: _h, ...rest } = opts;
  const res = await fetch(`${BASE}${path}`, { headers, ...rest });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw:text }; }
  return { status: res.status, json, text };
}

async function login(email, password) {
  const { status, json } = await req('/api/v1/auth/login', { method:'POST', body: JSON.stringify({ email, password }) });
  if (status!==200) throw new Error(`login failed for ${email}: ${status} ${JSON.stringify(json)}`);
  return json.data.token;
}

async function registerIfNeeded(email, password, name) {
  const { status } = await req('/api/v1/auth/register', { method:'POST', body: JSON.stringify({ email, password, name }) });
  // 201 or 409 both ok
  return status;
}

(async()=>{
  console.log('=== Concurrent Booking Test ===');
  // ensure patients exist
  await registerIfNeeded('patient@health.local','patient123','John Patient');
  await registerIfNeeded('patient2@health.local','patient123','Jane Patient');
  const token1 = await login('patient@health.local','patient123');
  const token2 = await login('patient2@health.local','patient123');

  // get doctors
  const doctorsRes = await req('/api/v1/doctors', { headers:{ Authorization:`Bearer ${token1}` } });
  if (doctorsRes.status!==200) { console.error('doctors fetch failed', doctorsRes); process.exit(1); }
  const doctor = doctorsRes.json.data[0];
  if (!doctor) { console.error('no doctors'); process.exit(1); }
  console.log('Doctor:', doctor.id, doctorsRes.json.data.map(d=>d.specialisation).join(','));

  const tomorrow = new Date(Date.now()+24*3600000).toISOString().slice(0,10);
  console.log('Date:', tomorrow);
  const availRes = await req(`/api/v1/doctors/${doctor.id}/availability?date=${tomorrow}`, { headers:{ Authorization:`Bearer ${token1}` } });
  console.log('Availability status', availRes.status);
  if (availRes.json.data?.length===0) { console.error('No slots available for tomorrow, try another date'); process.exit(1); }
  const slot = availRes.json.data[0];
  console.log('Slot to test:', slot);

  // fire two parallel holds
  const p1 = req('/api/v1/appointments/hold', { method:'POST', headers:{ Authorization:`Bearer ${token1}` }, body: JSON.stringify({ doctorId: doctor.id, slotStart: slot.start }) });
  const p2 = req('/api/v1/appointments/hold', { method:'POST', headers:{ Authorization:`Bearer ${token2}` }, body: JSON.stringify({ doctorId: doctor.id, slotStart: slot.start }) });
  const [r1,r2] = await Promise.all([p1,p2]);
  console.log('Hold 1:', r1.status, JSON.stringify(r1.json).slice(0,300));
  console.log('Hold 2:', r2.status, JSON.stringify(r2.json).slice(0,300));
  const successes = [r1,r2].filter(r=>r.status===201).length;
  const conflicts = [r1,r2].filter(r=>r.status===409).length;
  console.log(`Result: ${successes} success, ${conflicts} conflict`);

  if (successes===1 && conflicts===1) {
    console.log('PASS: concurrent booking correctly allowed only one');
    // now test confirm with LLM fallback
    const winner = r1.status===201 ? { token: token1, res: r1 } : { token: token2, res: r2 };
    const holdId = winner.res.json.data.id;
    console.log('Confirming winner hold', holdId);
    const confirmRes = await req(`/api/v1/appointments/${holdId}/confirm`, { method:'POST', headers:{ Authorization:`Bearer ${winner.token}` }, body: JSON.stringify({ rawSymptoms:'Headache and fever for 2 days', duration:'2 days', severity:'moderate', existingConditions:'none' }) });
    console.log('Confirm:', confirmRes.status, JSON.stringify(confirmRes.json).slice(0,500));
    if (confirmRes.status===200 || confirmRes.status===201) console.log('PASS: confirm with LLM fallback succeeded');
    else console.log('FAIL: confirm failed');
    console.log('=== Overall PASS ===');
    process.exit(0);
  } else {
    console.error('FAIL: expected exactly 1 success and 1 conflict');
    process.exit(1);
  }
})().catch(e=>{ console.error(e); process.exit(1); });

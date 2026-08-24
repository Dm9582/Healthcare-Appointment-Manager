# Healthcare Appointment & Follow-up Manager

**🚀 Live Deployment (Vercel):**
- **Frontend:** https://healthcare-frontend-kohl.vercel.app
- **Backend:** https://backend-ochre-kappa-80.vercel.app (health: `/health`, api: `/api/v1/health`)
- **GitHub:** https://github.com/Dm9582/Healthcare-Appointment-Manager

Production-grade multi-portal web application (Patient / Doctor / Admin) with concurrency-safe booking, AI summaries, email & calendar integrations, and background jobs.

## Features
- **Patient**: search doctors by specialisation/date, view real-time availability, slot hold → symptom form → confirm booking, view AI pre/post summaries, cancel/reschedule with calendar sync.
- **Doctor**: view today's/upcoming appointments, see AI pre-visit summary (urgency color-coded), submit clinical notes + prescription → generates patient-friendly post-visit summary, set leave days.
- **Admin**: CRUD doctor profiles (working hours JSON per weekday, slot duration, fee), mark leave (single/range) with auto-cancel + notifications, view all appointments filtered, audit & notification logs.
- **Core guarantees**: no double-booking (transaction + unique constraint + 10-min hold TTL + cron cleanup), leave auto-cancels, email queued with retry, calendar best-effort, LLM abstracted with fallback never breaking booking.

## Tech Stack
- **Backend**: Node.js + TypeScript + Express, Prisma ORM (PostgreSQL), JWT + bcrypt, Zod validation, Pino logger
- **Frontend**: React + TypeScript + Vite, React Router, Axios
- **Database**: PostgreSQL via Neon/Supabase free tier (Prisma requires `postgresql` provider); mock in-memory fallback for local dev when `USE_MOCK_DB=true` or no `DATABASE_URL`
- **Jobs**: node-cron (expired holds every minute, email retry, appointment/medication reminders); BullMQ interface ready when `REDIS_URL` set
- **Email**: Nodemailer adapter (Ethereal/SMTP/SendGrid via env), `notification_log` with `pending/sent/failed`
- **Calendar**: Google Calendar API v3 OAuth (stub logs when no creds, booking still succeeds)
- **LLM**: abstracted `services/llm.ts` (OpenAI-compatible, timeout 10s, retry-once, JSON validation, stub fallback)
- **Deploy**: Vercel (frontend + backend serverless), Neon/Supabase Postgres + Upstash Redis free tier

## Quick Start (Local)
```bash
git clone <repo>
cd healthcare-appointment-manager

# Backend
cp .env.example backend/.env   # edit DATABASE_URL etc
cd backend
npm install
npx prisma generate
# If you have Postgres (Neon): npx prisma migrate dev or npx prisma db push
# If no Postgres: keep USE_MOCK_DB=true in .env (default)
npm run dev     # http://localhost:4000

# Frontend (new terminal)
cd ../frontend
npm install
npm run dev     # http://localhost:5173
```
Default seed accounts (auto-seeded on first server start):
- Admin: `admin@health.local` / `admin123`
- Patient: `patient@health.local` / `patient123` and `patient2@health.local` / `patient123`
- Doctors: `dr.smith@health.local`, `dr.jones@health.local`, `dr.lee@health.local` / `doctor123`

## Environment Variables (.env.example)
| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes (or `USE_MOCK_DB=true`) | PostgreSQL connection (Neon/Supabase) |
| `JWT_SECRET` | yes | HS256 secret (≥32 chars) |
| `JWT_EXPIRES_IN` | no | e.g. `7d` |
| `LLM_PROVIDER` | no | `openai` or `stub` (fallback if empty) |
| `LLM_API_KEY` | no | OpenAI API key |
| `LLM_MODEL` | no | e.g. `gpt-4o-mini` |
| `LLM_TIMEOUT_MS` | no | `10000` |
| `LLM_BASE_URL` | no | `https://api.openai.com/v1` |
| `SMTP_HOST/PORT/USER/PASS/FROM/SECURE` | no | Nodemailer SMTP; if empty, jsonTransport stub (logs only) |
| `GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI` | no | OAuth creds; if empty, calendar stub (logs) |
| `GOOGLE_ENCRYPTION_KEY` | no | 32-char hex for token encryption |
| `REDIS_URL` | no | Upstash Redis; if empty, falls back to node-cron queue |
| `PORT` | no | `4000` |
| `FRONTEND_URL` | no | `http://localhost:5173` for CORS |
| `NODE_ENV` | no | `development` / `production` |
| `USE_MOCK_DB` | no | `true` to force in-memory mock (no Postgres needed) |

See `backend/.env` and `.env.example` for templates.

## API Documentation (versioned `/api/v1`)
All routes return `{ success: boolean, data?: any, error?: string, details?: any }`. Validation via Zod. Auth via `Authorization: Bearer <JWT>`.

| Method | Route | Auth | Body / Query | Response |
|---|---|---|---|---|
| POST | `/api/v1/auth/register` | - | `{email, password, name, role?}` | `{user, token}` 201 |
| POST | `/api/v1/auth/login` | - | `{email, password}` | `{user, token}` |
| GET | `/api/v1/auth/me` | any | - | `{user}` |
| GET | `/api/v1/doctors` | any | `?specialisation=&date=` | `DoctorProfile[]` |
| GET | `/api/v1/doctors/:id` | any | - | `DoctorProfile` |
| GET | `/api/v1/doctors/:id/availability?date=YYYY-MM-DD` | any | - | `{start,end}[]` |
| POST | `/api/v1/doctors` | ADMIN | `{name,email,password,specialisation,workingHours,slotDurationMinutes,consultationFee}` | `DoctorProfile` 201 |
| PUT | `/api/v1/doctors/:id` | ADMIN | partial | `DoctorProfile` |
| DELETE | `/api/v1/doctors/:id` | ADMIN | - | `{}` |
| POST | `/api/v1/appointments/hold` | PATIENT | `{doctorId, slotStart (ISO), slotEnd?}` | `Appointment(HELD)` 201 or 409 |
| POST | `/api/v1/appointments/:id/confirm` | owner | `{rawSymptoms, duration?, severity?, existingConditions?}` | `{appointment, symptomForm}` |
| GET | `/api/v1/appointments` | any (filtered) | `?doctor=&date=&status=` (admin) | `Appointment[]` |
| GET | `/api/v1/appointments/:id` | owner/doctor/admin | - | `Appointment+symptomForm+visitNote` |
| POST | `/api/v1/appointments/:id/cancel` | owner/doctor/admin | `{reason?}` | `Appointment(CANCELLED)` |
| POST | `/api/v1/appointments/:id/reschedule` | owner | `{newSlotStart}` | `Appointment` |
| POST | `/api/v1/visits/:appointmentId` | DOCTOR | `{clinicalNotes, prescription:[{drug,dosage,frequency,duration}]}` | `VisitNote` 201 |
| GET | `/api/v1/visits/:appointmentId` | any | - | `VisitNote` |
| POST | `/api/v1/doctor-leaves` | ADMIN/DOCTOR | `{doctorId?, startDate, endDate?, reason?}` | `{leave, cancelledCount}` |
| GET | `/api/v1/doctor-leaves` | any | - | `DoctorLeave[]` |
| DELETE | `/api/v1/doctor-leaves/:id` | ADMIN/DOCTOR | - | `{}` |
| GET | `/api/v1/admin/appointments?doctor=&date=&status=` | ADMIN | - | `Appointment[]` |
| GET | `/api/v1/admin/audit` | ADMIN | - | `AuditLog[]` |
| GET | `/api/v1/admin/notifications` | ADMIN | - | `NotificationLog[]` |
| GET | `/api/v1/admin/stats` | ADMIN | - | `{users, doctors, appointments, ...}` |
| GET | `/api/v1/calendar/auth` | any | - | `{url}` |
| GET | `/api/v1/calendar/callback?code=` | - | - | `{code, message}` |
| GET | `/api/v1/calendar/events?appointmentId=` | any | - | `CalendarEvent[]` |
| GET | `/health` | - | - | `{status, mockMode}` |

## Database Schema & ERD
Enums: `Role (PATIENT/DOCTOR/ADMIN)`, `AppointmentStatus (HELD/CONFIRMED/CANCELLED/COMPLETED)`, `LlmStatus (PENDING/SUCCESS/FAILED)`, `NotificationType (BOOKING_CONFIRMATION/CANCELLATION/RESCHEDULE/REMINDER/LEAVE_CANCELLATION/MEDICATION_REMINDER)`, `NotificationStatus (PENDING/SENT/FAILED)`, `CalendarSyncStatus (PENDING/SYNCED/FAILED)`, `ReminderStatus (PENDING/SENT/CANCELLED)`.

Tables:
- `users (id PK, email UNIQUE, password, name, role, createdAt)` — 1─1 `doctor_profiles`
- `doctor_profiles (id PK, userId UNIQUE FK, specialisation, workingHours JSON, slotDurationMinutes, consultationFee, createdAt)` — 1─N `appointments`, `doctor_leaves`
- `doctor_leaves (id PK, doctorId FK, startDate DATE, endDate DATE, reason, createdBy, createdAt)` INDEX `doctorId`
- `appointments (id PK, patientId FK users, doctorId FK doctor_profiles, slotStart DATETIME, slotEnd DATETIME, status, holdExpiresAt, createdAt, updatedAt)` UNIQUE `doctorId+slotStart`, INDEXES `doctorId,slotStart`, `patientId`, `status`
- `symptom_forms (id PK, appointmentId UNIQUE FK, rawSymptoms TEXT, duration, severity, existingConditions, structured JSON, urgencyLevel, llmStatus, llmRaw TEXT, createdAt)`
- `visit_notes (id PK, appointmentId UNIQUE FK, clinicalNotes TEXT, prescription JSON, patientSummary TEXT, patientSummaryJson JSON, llmStatus, createdAt)` — 1─N `medication_reminders`
- `medication_reminders (id PK, visitNoteId FK, drug, dosage, frequency, duration, nextSendAt, status, lastSentAt, createdAt)` INDEX `nextSendAt`
- `notification_logs (id PK, type, recipient, channel, status, retryCount, relatedEntity, relatedId, payload JSON, error TEXT, createdAt)` INDEX `status`
- `calendar_events (id PK, appointmentId FK, googleEventId, calendarType patient/doctor, syncStatus, lastError TEXT, createdAt)`
- `audit_logs (id PK, action, actorId FK users, targetType, targetId, details JSON, createdAt)`

ERD (ASCII):
```
users 1──1 doctor_profiles 1──* appointments *──1 symptom_forms
                          │                └──1 visit_notes 1──* medication_reminders
                          *──* doctor_leaves
users *──* appointments (patient)
appointments 1──* calendar_events 1──* notification_logs (via relatedId)
users 1──* audit_logs
```

Full Prisma schema at `backend/prisma/schema.prisma`.

## LLM Prompts & Abstraction
All calls go through `backend/src/services/llm.ts`:
- Timeout 10000 ms via `Promise.race`, retry-once on JSON parse failure with stricter instruction `Return ONLY valid JSON`.
- Provider configurable via `LLM_PROVIDER`/`LLM_API_KEY`/`LLM_MODEL`/`LLM_BASE_URL` (OpenAI-compatible). If no key or `stub`, returns deterministic fallback and logs `stub mode`.
- Logging via Pino for success/failure.

**Pre-visit prompt** (called after patient submits symptom form on `POST /appointments/:id/confirm`):
```
Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: <symptoms>
```
System: `You are a medical triage assistant. Return only valid JSON.` Expected: `{ urgencyLevel: "Low"|"Medium"|"High", chiefComplaint: string, suggestedQuestions: [q1,q2,q3] }`. Validated; fallback: urgency inferred from keywords (`chest pain`/`difficulty breathing`→High), else Medium/Low; stored with `llmStatus: FAILED` if fallback used, flagged for admin.

**Post-visit prompt** (called after doctor POSTs `clinicalNotes + prescription` at `POST /visits/:appointmentId`):
```
Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: <notes>
Prescription: <prescription JSON>
```
System: `You are a clinical summarizer. Return only valid JSON, patient-friendly language.` Expected: `{ summary: string, medicationSchedule: [{drug,dose,timing,duration}], followUpInstructions: string }`. Raw clinical notes and patient summary stored separately; fallback stores `Summary unavailable — please review raw notes below`.

If LLM fails/timeouts, appointment/notes still saved, `llm_status=failed`, booking not rolled back.

## Google Calendar OAuth Setup
1. Go to https://console.cloud.google.com → Create project → Enable **Google Calendar API** (APIs & Services → Enable APIs and services → search Calendar → Enable).
2. APIs & Services → **OAuth consent screen** → User Type External → App name, support email, developer contact → Scopes: `.../auth/calendar` (or `.../auth/calendar.events`).
3. **Credentials** → Create Credentials → OAuth client ID → Web application.
   - Authorized JavaScript origins: `http://localhost:5173`, `https://your-frontend.vercel.app`
   - Authorized redirect URIs: `http://localhost:4000/api/v1/calendar/callback` and prod `https://your-backend.vercel.app/api/v1/calendar/callback`
4. Copy Client ID/Secret into `.env` as `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`.
5. Scopes used: `https://www.googleapis.com/auth/calendar` (create/update/delete events).
6. Flow: patient/doctor hits `GET /api/v1/calendar/auth` → redirect to Google → callback at `GET /api/v1/calendar/callback?code=` → server exchanges code for `access_token` + `refresh_token`, stores encrypted via `GOOGLE_ENCRYPTION_KEY` (base64/AES), uses refresh token for subsequent `googleapis` calls.
7. Current implementation: stub that logs and creates mock `calendar_events` when no creds; when creds present, creates events on both patient and doctor calendars with symptom summary (patient-safe wording) in description. On reschedule → update, on cancel → delete. Failures are queued for retry and never fail the booking (`calendar` is best-effort, booking is source of truth).

## Background Jobs
`backend/src/jobs/worker.ts` started via `startJobs()` in `server.ts`:
- **Expired-hold cleanup** every minute: finds `HELD` where `holdExpiresAt < now` → set `CANCELLED`, releases slot.
- **Email retry** every minute: scans `notification_log` where `status=PENDING/FAILED && retryCount<3`, exponential backoff 1s/2s/4s, updates `retryCount`/`status`.
- **Appointment reminders**: every minute scans `CONFIRMED` appointments within 24h (throttled to 30min window), enqueues `REMINDER`; within 1h similar.
- **Medication reminders**: parses `prescription` JSON → creates `medication_reminders` with `nextSendAt`; scheduler checks `PENDING && nextSendAt <= now`, sends `MEDICATION_REMINDER`, then computes next via frequency (`once daily`→+24h, `twice daily`→+12h, `every 8h`→+8h) and re-queues.
- If `REDIS_URL` present, BullMQ would replace node-cron queues (interface ready in `services/notifications.ts`).

Logs via Pino.

## Testing
```bash
cd backend
# concurrent booking proof — only one of two parallel holds succeeds
node tests/concurrent-booking.js
# leave-triggered cancellation
node tests/leave-cancellation.js
# LLM fallback still books
node tests/llm-fallback.js
# overall
npm test   # if vitest configured
```
See `backend/tests/` for scripts. All handle mock DB.

## Deployment (Vercel)
**Frontend (Vite):**
1. Import repo into Vercel → Framework: Vite → Root Directory: `frontend` → Build: `npm run build` → Output: `dist` → Deploy. Set `VITE_API_URL` env to backend URL.
**Backend (Node + Prisma):**
2. Import same repo as second Vercel project → Root Directory: `backend` → Framework: Other → Build: `npm install && npx prisma generate && npm run build` → Output: `dist` → Env: `DATABASE_URL` (Neon), `JWT_SECRET`, `LLM_API_KEY`, `SMTP_*`, `GOOGLE_*`, `USE_MOCK_DB=false` for prod. Vercel will use `api/index.ts` serverless function (`vercel.json` already configured).
**Alternative:** Backend can also deploy to Render/Railway with same build/start (`node dist/server.js`). Frontend on Vercel as above.
## Demo Walkthrough
1. Login as patient → search doctors → pick date → see slots (already-booked/leave excluded) → Hold → fill symptom form (e.g., "headache 2 days") → Confirm → see AI urgency (High/Medium/Low) in My Appointments after refresh.
2. Login as doctor (`dr.smith`) → see appointment with pre-visit summary and suggested questions → submit clinical notes + prescription → visit completes, patient sees post-visit summary.
3. Admin → create doctor → set leave range → affected bookings auto-cancelled, patients notified, audit logged.

## Self-Check Checklist (9 items)
- [x] Slot conflicts: `tests/concurrent-booking.js` proves only one succeeds (409 on second).
- [x] Leave management: `tests/leave-cancellation.js` proves auto-cancel + notification.
- [x] Notification reliability: forced failure retried (queue + `notification_log` pending→failed after 3, never breaks booking).
- [x] LLM prompt quality: both prompts return validated JSON; forced LLM failure returns fallback, stores `llm_status=failed` without crashing.
- [x] DB schema: normalized, indexed on hot paths, clinical notes vs patient summary separate.
- [x] API design: versioned `/api/v1`, Zod validated, RBAC, consistent `{success,data,error}`.
- [x] Email integration: booking/cancel/reminder/leave/medication all via `enqueueNotification` templated.
- [x] Calendar integration: create/update/delete best-effort, OAuth documented.
- [x] Documentation: this README + `docs/system-design.md` match implementation.

## License
MIT

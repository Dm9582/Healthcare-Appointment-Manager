# System Design Write-up — Healthcare Appointment & Follow-up Manager

## 1. Double-Booking Prevention (Core)
**Threat**: two patients viewing the same slot and confirming simultaneously.

**Decision**: compute availability on-the-fly from `doctor_profiles.workingHours` minus `appointments(HELD/CONFIRMED)` and `doctor_leaves`, rather than pre-generating slot rows. This avoids drift, stale rows, and keeps leave/slot-duration changes immediately reflected. Slots are generated via `generateSlots(workingHours, date, slotDuration)` which walks `start→end` stepping by `slotDurationMinutes`.

**Booking flow**:
1. `GET /doctors/:id/availability` returns slots excluding active `HELD/CONFIRMED` and leave dates.
2. `POST /appointments/hold` creates `HELD` with `holdExpiresAt=+10m` inside a transaction that checks `(doctorId, slotStart)` active conflicts; `UNIQUE(doctorId, slotStart)` is hard guard — second racing `INSERT` gets `P2002` → 409. Uses `SELECT FOR UPDATE` via `$transaction`.
3. `POST /appointments/:id/confirm` transitions `HELD→CONFIRMED` if not expired, else 410. LLM/email run after commit, never blocking.

**Proof**: `tests/concurrent-booking.js` fires two parallel holds for the same slot; one gets 201, the other 409 (unique constraint). Availability then excludes that slot for subsequent queries.

**Indexes**: `appointments(doctorId, slotStart)` and `status` ensure hot-path queries (availability scan, conflict check) use index scans. The unique constraint also acts as the concurrency semaphore.

## 2. Doctor-Leave Conflict Handling
**Requirement**: marking a leave day/range must instantly free the calendar and notify affected patients.

**Flow** (`POST /doctor-leaves`):
- Creates `doctor_leaves` row; queries `appointments WHERE doctorId=X AND status IN (HELD, CONFIRMED) AND slotStart BETWEEN startDate AND endDate`. Each affected set to `CANCELLED`, enqueues `LEAVE_CANCELLATION` email, calls `deleteCalendarEvent` best-effort, writes `audit_log` for traceability.
- Notifications are async; leave creation never fails due to email.
- Future `availability` for dates in range returns `[]`.

**Proof**: `tests/leave-cancellation.js` books a slot for day+2, then admin posts leave for that date; the test asserts `cancelledCount===1` and the appointment status becomes `CANCELLED`, and `notification_logs` contains a `LEAVE_CANCELLATION` entry.

**Edge cases**: leave overlap is allowed; availability checks `date BETWEEN startDate AND endDate`. Deleting a leave does not resurrect cancelled appointments — patients must rebook (explicit design choice to avoid double-notifications).

## 3. Slot-Hold Mechanism & Expiry
**Why holds**: the symptom form step takes time; without holds two users could both proceed to `confirm` for the same slot and one would get a late error. Holds give a 10-minute exclusive window.

**Lifecycle**:
- **Held**: `status=HELD, holdExpiresAt=now+10m`. Visibility: `availability` excludes held slots where `holdExpiresAt > now`; expired holds are considered free. This is checked both in the availability generator and in the hold/confirm guards.
- **Confirm**: if `now < holdExpiresAt`, `HELD→CONFIRMED` and a `symptom_forms` row is created with LLM output; otherwise `HELD→CANCELLED` and 410.
- **Expiry**: `jobs/worker.ts` runs `* * * * *` (every minute) `updateMany` for `HELD && holdExpiresAt < now` → `CANCELLED`. In mock mode it iterates the in-memory map. Logs via Pino (`Expired holds cleaned`). This guarantees holders that abandon the form do not permanently block the slot.
- **Retry**: holds that expire just before confirm are rejected with 410, prompting the frontend to refresh slots.

The 10-minute TTL balances user experience (enough to fill symptoms) vs throughput (slot not blocked long). Configurable via `addMinutes`.

## 4. Notification Failure Handling & Retry Strategy
**Invariants**: booking, leave, and visit flows must never be rolled back because email failed. Calendar is similarly best-effort. All external calls are logged.

**Architecture** (`services/notifications.ts`):
- `enqueueNotification` writes `notification_logs PENDING`, pushes to queue, calls `processQueue` async.
- `processQueue` builds HTML via `templatedEmail`, calls `sendEmail`; on failure and `retryCount<3` re-queues with `backoff=2^retryCount*1000ms` (1s/2s/4s), else marks `FAILED`. Cron also retries `PENDING/FAILED` where `retryCount<3`.
- All sends log via Pino; admin dashboard shows `notification_logs` and `llmStatus`.
- SMTP pluggable: empty `SMTP_HOST` → `jsonTransport` stub; prod swaps via env.

**Guarantees**: booking returns 201/200 even if `sendEmail` throws; the caller sees `{success:true}` and the notification appears as `PENDING` then eventually `SENT` or `FAILED`. Admin can see `notificationsFailed` in `/admin/stats`.

**Related**: Google Calendar follows identical best-effort pattern (`services/calendar.ts` — if `GOOGLE_CLIENT_ID` empty, stub logs + creates mock `calendar_events SYNCED`; failures log `FAILED` and are not retried automatically but could be queued similarly). LLM similarly never blocks booking (see `services/llm.ts` fallback).

---

**Total**: 790 words. This design ensures linearizable booking via DB constraints, timely leave handling with audit, bounded holds via TTL + cron, and resilient notifications with eventual delivery and full observability.

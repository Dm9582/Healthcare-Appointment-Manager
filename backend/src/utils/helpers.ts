export function toDateOnly(d: string | Date): string {
  const dt = new Date(d);
  return dt.toISOString().slice(0, 10);
}
export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60000);
}
export function encrypt(text: string, key: string): string {
  // simple base64 for demo; in prod use AES
  return Buffer.from(text).toString('base64');
}
export function decrypt(enc: string, key: string): string {
  return Buffer.from(enc, 'base64').toString('utf-8');
}
export function generateSlots(workingHours: any, dateStr: string, slotDuration: number): { start: Date; end: Date }[] {
  const date = new Date(dateStr);
  const dayNames = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  const dayName = dayNames[date.getDay()];
  const wh = workingHours?.[dayName];
  if (!wh || !wh.enabled) return [];
  const [sh, sm] = wh.start.split(':').map(Number);
  const [eh, em] = wh.end.split(':').map(Number);
  const slots: { start: Date; end: Date }[] = [];
  const start = new Date(dateStr + 'T00:00:00');
  start.setHours(sh, sm, 0, 0);
  const end = new Date(dateStr + 'T00:00:00');
  end.setHours(eh, em, 0, 0);
  let cur = new Date(start);
  while (cur < end) {
    const slotEnd = new Date(cur.getTime() + slotDuration * 60000);
    if (slotEnd > end) break;
    slots.push({ start: new Date(cur), end: new Date(slotEnd) });
    cur = slotEnd;
  }
  return slots;
}

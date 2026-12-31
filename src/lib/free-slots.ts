import { findConflict, fromMin, isoDate, toMin } from "./schedule";
import type { Appointment, Service } from "./types";

export const OPEN = "08:00";
export const CLOSE = "19:00";
export const STEP = 15;

/** Every start time (step of 15 min) where the service fits inside opening hours without overlapping. */
export function freeSlots(appts: Appointment[], services: Service[], date: string, serviceId: string, now: Date = new Date()): string[] {
  const dur = services.find((s) => s.id === serviceId)?.duration;
  if (!dur) return [];
  const out: string[] = [];
  const today = isoDate(now);
  if (date < today) return [];
  // Hoje: só horários a partir de agora.
  const earliest = date === today ? now.getHours() * 60 + now.getMinutes() : 0;
  for (let t = toMin(OPEN); t + dur <= toMin(CLOSE); t += STEP) {
    if (t < earliest) continue;
    const time = fromMin(t);
    if (!findConflict(appts, services, { date, time, serviceId })) out.push(time);
  }
  return out;
}

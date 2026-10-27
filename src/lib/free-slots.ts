import { findConflict, fromMin, toMin } from "./schedule";
import type { Appointment, Service } from "./types";

export const OPEN = "08:00";
export const CLOSE = "19:00";
export const STEP = 15;

/** Every start time (step of 15 min) where the service fits inside opening hours without overlapping. */
export function freeSlots(appts: Appointment[], services: Service[], date: string, serviceId: string): string[] {
  const dur = services.find((s) => s.id === serviceId)?.duration;
  if (!dur) return [];
  const out: string[] = [];
  for (let t = toMin(OPEN); t + dur <= toMin(CLOSE); t += STEP) {
    const time = fromMin(t);
    if (!findConflict(appts, services, { date, time, serviceId })) out.push(time);
  }
  return out;
}

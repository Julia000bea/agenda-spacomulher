import type { Appointment, Service } from "./types";

/** Uses current catalog prices, not payments; cancelled appointments do not contribute. */
export function clinicSummary(appointments: Appointment[], services: Service[], year: number) {
  const prices = new Map(services.map((service) => [service.id, Math.round(service.price * 100)]));
  const months = Array.from({ length: 12 }, (_, index) => ({
    month: `${year}-${String(index + 1).padStart(2, "0")}`,
    count: 0,
    cents: 0,
  }));
  for (const appointment of appointments) {
    if (appointment.status === "cancelado" || !appointment.date.startsWith(`${year}-`)) continue;
    const month = months[Number(appointment.date.slice(5, 7)) - 1];
    if (!month) continue;
    month.count += 1;
    month.cents += prices.get(appointment.serviceId) ?? 0;
  }
  const count = months.reduce((sum, month) => sum + month.count, 0);
  const total = months.reduce((sum, month) => sum + month.cents, 0) / 100;
  return {
    months: months.map(({ month, count, cents }) => ({ month, count, total: cents / 100 })),
    count,
    total,
    averageCount: count / 12,
    averageValue: total / 12,
  };
}
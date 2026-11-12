import { describe, expect, it } from "vitest";
import { clinicSummary } from "@/lib/clinic-summary";
import type { Appointment, Service } from "@/lib/types";

const services: Service[] = [{ id: "s", name: "Limpeza", duration: 60, price: 120.50 }];
const base = { clientId: "c", serviceId: "s", time: "10:00" };
const appointments: Appointment[] = [
  { ...base, id: "a", date: "2026-01-10", status: "concluido" },
  { ...base, id: "b", date: "2026-01-11", status: "agendado" },
  { ...base, id: "c", date: "2026-03-10", status: "concluido" },
  { ...base, id: "d", date: "2026-03-11", status: "cancelado" },
  { ...base, id: "e", date: "2025-01-10", status: "concluido" },
];

describe("clinic summary", () => {
  it("counts scheduled and completed appointments, excluding cancelled ones and other years", () => {
    expect(clinicSummary(appointments, services, 2026).count).toBe(3);
  });
  it("sums one service price per eligible appointment", () => {
    expect(clinicSummary(appointments, services, 2026).total).toBe(361.50);
  });
  it("groups appointments and amounts by calendar month", () => {
    expect(clinicSummary(appointments, services, 2026).months.slice(0, 3)).toEqual([
      { month: "2026-01", count: 2, total: 241 },
      { month: "2026-02", count: 0, total: 0 },
      { month: "2026-03", count: 1, total: 120.50 },
    ]);
  });
  it("averages across all twelve months, including empty months", () => {
    const summary = clinicSummary(appointments, services, 2026);
    expect(summary.averageCount).toBe(0.25);
    expect(summary.averageValue).toBe(30.125);
  });
  it("returns zero totals and averages for an empty year", () => {
    const summary = clinicSummary(appointments, services, 2027);
    expect([summary.count, summary.total, summary.averageCount, summary.averageValue]).toEqual([0, 0, 0, 0]);
    expect(summary.months).toHaveLength(12);
  });
});
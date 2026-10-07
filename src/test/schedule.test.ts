import { describe, it, expect } from "vitest";
import { findConflict, fillTemplate, dayLabel } from "@/lib/schedule";
import type { Appointment, Service } from "@/lib/types";

const services: Service[] = [{ id: "s", name: "Limpeza", duration: 60, price: 100 }];
const appts: Appointment[] = [
  { id: "a", clientId: "c", serviceId: "s", date: "2026-10-06", time: "10:00", status: "agendado" },
];

describe("overlap", () => {
  it("blocks a slot that starts inside another service's duration", () => {
    expect(findConflict(appts, services, { date: "2026-10-06", time: "10:30", serviceId: "s" })).not.toBeNull();
  });
  it("allows a slot that starts exactly when the previous ends", () => {
    expect(findConflict(appts, services, { date: "2026-10-06", time: "11:00", serviceId: "s" })).toBeNull();
  });
  it("ignores cancelled appointments", () => {
    const c: Appointment[] = [{ ...appts[0]!, status: "cancelado" }];
    expect(findConflict(c, services, { date: "2026-10-06", time: "10:00", serviceId: "s" })).toBeNull();
  });
});

describe("reminder", () => {
  it("fills fields and labels tomorrow", () => {
    expect(dayLabel("2026-10-07", "2026-10-06")).toBe("amanhã");
    expect(fillTemplate("{nome} {servico} {dia} {hora}", { nome: "Ana", servico: "Limpeza", dia: "hoje", hora: "10:00" })).toBe(
      "Ana Limpeza hoje 10:00",
    );
  });
});

import { reminderTargets, pendingCount } from "@/lib/schedule";
describe("pending reminders", () => {
  const base = { clientId: "c", serviceId: "s", time: "10:00" } as const;
  it("looks up to 3 days ahead (saturday -> monday)", () => {
    const l = reminderTargets([{ ...base, id: "x", date: "2026-10-12", status: "agendado" }], "2026-10-10");
    expect(l?.length).toBe(1);
  });
  it("returns null beyond 3 days", () => {
    expect(reminderTargets([{ ...base, id: "x", date: "2026-10-14", status: "agendado" }], "2026-10-10")).toBeNull();
  });
  it("ignores cancelled and counts only unsent", () => {
    const l = reminderTargets([
      { ...base, id: "a", date: "2026-10-11", status: "agendado" },
      { ...base, id: "b", date: "2026-10-11", status: "agendado", lembrete_enviado_em: "2026-10-10T12:00:00Z" },
      { ...base, id: "c", date: "2026-10-11", status: "cancelado" },
    ], "2026-10-10")!;
    expect(l.length).toBe(2);
    expect(pendingCount(l)).toBe(1);
  });
});

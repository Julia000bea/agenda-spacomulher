import { describe, expect, it } from "vitest";
import { freeSlots } from "@/lib/free-slots";

const services = [{ id: "s", name: "Limpeza", duration: 60, price: 100 }];

describe("freeSlots", () => {
  it("skips times that overlap an existing appointment", () => {
    const appts = [{ id: "a", clientId: "c", serviceId: "s", date: "2026-10-28", time: "10:00", status: "agendado" as const }];
    const r = freeSlots(appts, services, "2026-10-28", "s");
    expect(r).toContain("09:00");
    expect(r).not.toContain("09:15");
    expect(r).not.toContain("10:45");
    expect(r).toContain("11:00");
  });
  it("only offers starts that finish by 19:00", () => {
    const r = freeSlots([], services, "2026-10-28", "s");
    expect(r[0]).toBe("08:00");
    expect(r.at(-1)).toBe("18:00");
  });
});

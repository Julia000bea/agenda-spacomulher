import { describe, expect, it } from "vitest";
import { durationConflicts, parsePrice, slugify } from "@/lib/schedule";

describe("parsePrice", () => {
  it("accepts Brazilian formats", () => {
    expect(parsePrice("150")).toBe(150);
    expect(parsePrice("150,50")).toBe(150.5);
    expect(parsePrice("1.234,56")).toBe(1234.56);
    expect(parsePrice("R$ 80")).toBe(80);
    expect(parsePrice("99.9")).toBe(99.9);
  });
  it("rejects garbage", () => {
    for (const v of ["", "abc", "-5", "1,2,3"]) expect(parsePrice(v)).toBeNaN();
  });
});

describe("durationConflicts", () => {
  const services = [
    { id: "a", name: "A", duration: 60, price: 0 },
    { id: "b", name: "B", duration: 30, price: 0 },
  ];
  const appts = [
    { id: "1", clientId: "c", serviceId: "a", date: "2026-12-01", time: "09:00", status: "agendado" as const },
    { id: "2", clientId: "c", serviceId: "b", date: "2026-12-01", time: "10:00", status: "agendado" as const },
  ];
  it("flags appointments that would overlap after a longer duration", () => {
    expect(durationConflicts(appts, services, "a", 90).map((a) => a.id)).toEqual(["1"]);
  });
  it("allows durations that still fit", () => {
    expect(durationConflicts(appts, services, "a", 60)).toEqual([]);
  });
});

describe("slugify", () => {
  it("removes accents for file names", () => {
    expect(slugify("Ana Júlia Conceição")).toBe("ana-julia-conceicao");
  });
});

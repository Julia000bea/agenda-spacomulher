import type { Appointment, Service } from "./types";

export const toMin = (t: string) => {
  const [h = 0, m = 0] = t.split(":").map(Number);
  return h * 60 + m;
};
export const fromMin = (n: number) =>
  `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const addDays = (iso: string, n: number) => {
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number);
  return isoDate(new Date(y, m - 1, d + n));
};

/** Returns the conflicting appointment (ignoring cancelled ones), or null. */
export function findConflict(
  appts: Appointment[],
  services: Service[],
  cand: { date: string; time: string; serviceId: string; id?: string | undefined },
): Appointment | null {
  const dur = (id: string) => services.find((s) => s.id === id)?.duration ?? 0;
  const start = toMin(cand.time);
  const end = start + dur(cand.serviceId);
  return (
    appts.find((a) => {
      if (a.id === cand.id || a.status === "cancelado" || a.date !== cand.date) return false;
      const s = toMin(a.time);
      const e = s + dur(a.serviceId);
      return start < e && s < end;
    }) ?? null
  );
}

export function dayLabel(date: string, today: string) {
  if (date === today) return "hoje";
  if (date === addDays(today, 1)) return "amanhã";
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

export function fillTemplate(
  tpl: string,
  v: { nome: string; servico: string; dia: string; hora: string },
) {
  return tpl
    .replaceAll("{nome}", v.nome)
    .replaceAll("{servico}", v.servico)
    .replaceAll("{dia}", v.dia)
    .replaceAll("{hora}", v.hora);
}

export function waLink(phone: string, msg: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length <= 11) digits = "55" + digits;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

export const brl = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Next day (1–3 days ahead of today) that has "agendado" appointments; returns that day's list or null. */
export function reminderTargets(appts: Appointment[], today: string): Appointment[] | null {
  for (let i = 1; i <= 3; i++) {
    const day = addDays(today, i);
    const list = appts
      .filter((a) => a.date === day && a.status === "agendado")
      .sort((a, b) => a.time.localeCompare(b.time));
    if (list.length) return list;
  }
  return null;
}

export const pendingCount = (list: Appointment[]) => list.filter((a) => !a.lembrete_enviado_em).length;

export const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** Aceita "150", "150,50", "1.234,56" e "1234.56". Retorna NaN se inválido. */
export function parsePrice(raw: string): number {
  const t = raw.trim().replace(/^R\$\s*/i, "");
  if (!t) return NaN;
  const normalized = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return /^\d+(\.\d{1,2})?$/.test(normalized) ? Number(normalized) : NaN;
}

/** Atendimentos que passariam a se sobrepor se o serviço mudar de duração. */
export function durationConflicts(appts: Appointment[], services: Service[], serviceId: string, newDuration: number) {
  const changed = services.map((s) => (s.id === serviceId ? { ...s, duration: newDuration } : s));
  return appts.filter(
    (a) => a.serviceId === serviceId && a.status !== "cancelado" &&
      findConflict(appts, changed, { date: a.date, time: a.time, serviceId, id: a.id }) !== null,
  );
}

/** Nome de arquivo seguro, sem acentos: "Ana Júlia" -> "ana-julia". */
export const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cliente";

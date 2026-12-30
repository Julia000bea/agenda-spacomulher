import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Appointment, Client, Service, State } from "./types";

export const DEFAULT_TEMPLATE =
  "Oi, {nome}! 🌸 Passando para lembrar do seu horário de {servico} {dia} às {hora}. Posso confirmar?";

let generation = 0;
let queue: Promise<unknown> = Promise.resolve();

const empty = (): State => ({
  services: [],
  clients: [],
  appointments: [],
  template: DEFAULT_TEMPLATE,
  theme: "light",
  lembreteAuto: false,
  lembreteHora: 9,
  loaded: false,
});

let state: State = empty();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// ---- row mapping (database <-> app) ----
type ClienteRow = { id: string; nome: string; whatsapp: string; data_nascimento: string | null; observacoes: string; consentimento_lgpd: boolean; consentimento_em: string };
type ServicoRow = { id: string; nome: string; duracao_min: number; preco: number };
type AtendRow = {
  id: string; cliente_id: string; servico_id: string; data: string; horario: string; situacao: string;
  lembrete_enviado_em: string | null; lembrete_via: Appointment["lembrete_via"]; lembrete_erro: string | null;
};

const toClient = (r: ClienteRow): Client => ({
  id: r.id, name: r.nome, phone: r.whatsapp, birth: r.data_nascimento ?? "", notes: r.observacoes,
  consent: r.consentimento_lgpd, consentAt: r.consentimento_em,
});
const fromClient = (c: Client) => ({
  id: c.id, nome: c.name, whatsapp: c.phone, data_nascimento: c.birth || null, observacoes: c.notes,
  consentimento_lgpd: c.consent, consentimento_em: c.consentAt,
});
const toService = (r: ServicoRow): Service => ({ id: r.id, name: r.nome, duration: r.duracao_min, price: Number(r.preco) });
const fromService = (s: Service) => ({ id: s.id, nome: s.name, duracao_min: s.duration, preco: s.price });
const toAppt = (r: AtendRow): Appointment => ({
  id: r.id, clientId: r.cliente_id, serviceId: r.servico_id, date: r.data, time: r.horario.slice(0, 5),
  status: r.situacao as Appointment["status"], lembrete_enviado_em: r.lembrete_enviado_em,
  lembrete_via: r.lembrete_via ?? null, lembrete_erro: r.lembrete_erro ?? null,
});
const fromAppt = (a: Appointment) => ({
  id: a.id, cliente_id: a.clientId, servico_id: a.serviceId, data: a.date, horario: a.time, situacao: a.status,
});
/** Campos do lembrete só vão para o banco quando o app de fato os mudou. Assim, editar um atendimento com a
 *  tela desatualizada não apaga um lembrete que o envio automático mandou nesse meio-tempo. */
const reminderFields = (a: Appointment) => ({
  lembrete_enviado_em: a.lembrete_enviado_em ?? null,
  lembrete_via: a.lembrete_enviado_em ? (a.lembrete_via ?? "manual") : null,
  lembrete_erro: a.lembrete_enviado_em ? null : (a.lembrete_erro ?? null),
});
export function appointmentRows(prev: Appointment[], upserts: Appointment[]) {
  const before = new Map(prev.map((x) => [x.id, x]));
  const withReminder: (ReturnType<typeof fromAppt> & ReturnType<typeof reminderFields>)[] = [];
  const plain: ReturnType<typeof fromAppt>[] = [];
  for (const a of upserts) {
    const p = before.get(a.id);
    if (!p || (p.lembrete_enviado_em ?? null) !== (a.lembrete_enviado_em ?? null)) withReminder.push({ ...fromAppt(a), ...reminderFields(a) });
    else plain.push(fromAppt(a));
  }
  return { withReminder, plain };
}

/** Loads all of the signed-in user's data. RLS limits every query to her own rows. */
export async function loadData() {
  const current = generation;
  const [c, s, a, cfg] = await Promise.all([
    supabase.from("clientes").select("*"),
    supabase.from("servicos").select("*").order("created_at"),
    supabase.from("atendimentos").select("*"),
    supabase.from("configuracoes").select("mensagem_lembrete, tema, lembrete_auto, lembrete_hora").maybeSingle(),
  ]);
  if (current !== generation) return;
  lastLoad = Date.now();
  const err = c.error ?? s.error ?? a.error ?? cfg.error;
  if (err) {
    toast.error("Não foi possível carregar os dados. Verifique a internet e tente de novo.");
    return;
  }
  state = {
    ...state,
    clients: (c.data as ClienteRow[]).map(toClient),
    services: (s.data as ServicoRow[]).map(toService),
    appointments: (a.data as AtendRow[]).map(toAppt),
    template: cfg.data?.mensagem_lembrete ?? DEFAULT_TEMPLATE,
    theme: cfg.data?.tema === "dark" ? "dark" : "light",
    lembreteAuto: cfg.data?.lembrete_auto === true,
    lembreteHora: typeof cfg.data?.lembrete_hora === "number" ? cfg.data.lembrete_hora : 9,
    loaded: true,
  };
  emit();
}

/** Recarrega os dados depois das gravações pendentes (ex.: ao voltar para o app, para ver lembretes automáticos). */
let lastLoad = 0;
export function refreshData(minIntervalMs = 60_000) {
  if (!state.loaded || Date.now() - lastLoad < minIntervalMs) return;
  lastLoad = Date.now();
  queue = queue.then(() => loadData()).catch(() => undefined);
}

export function clearData() {
  generation++;
  state = { ...empty(), theme: state.theme };
  emit();
}

function diff<T extends { id: string }>(prev: T[], next: T[]) {
  const pm = new Map(prev.map((x) => [x.id, x]));
  const nm = new Map(next.map((x) => [x.id, x]));
  const upserts = next.filter((x) => JSON.stringify(pm.get(x.id)) !== JSON.stringify(x));
  const deletes = prev.filter((x) => !nm.has(x.id)).map((x) => x.id);
  return { upserts, deletes };
}

function friendly(msg: string) {
  if (msg.includes("conflito") || msg.includes("exclusion constraint")) return "Esse horário bate com outro atendimento. Escolha outro horário.";
  if (msg.includes("Consentimento")) return "Marque o consentimento da cliente para salvar a ficha.";
  if (msg.includes("foreign key") || msg.includes("violates")) return "Não foi possível salvar: este item está ligado a outros registros.";
  return "Não foi possível salvar. Verifique a internet e tente de novo.";
}

async function persist(prev: State, next: State, current: number) {
  const c = diff(prev.clients, next.clients);
  const s = diff(prev.services, next.services);
  const a = diff(prev.appointments, next.appointments);
  const steps: (() => PromiseLike<{ error: { message: string } | null }>)[] = [];
  const clientDeletes = new Set(c.deletes);
  const appointmentDeletes = a.deletes.filter(id => !prev.appointments.some(x => x.id === id && clientDeletes.has(x.clientId)));
  if (appointmentDeletes.length) steps.push(() => supabase.from("atendimentos").delete().in("id", appointmentDeletes));
  if (c.upserts.length) steps.push(() => supabase.from("clientes").upsert(c.upserts.map(fromClient)));
  if (s.upserts.length) steps.push(() => supabase.from("servicos").upsert(s.upserts.map(fromService)));
  if (a.upserts.length) {
    const rows = appointmentRows(prev.appointments, a.upserts);
    if (rows.withReminder.length) steps.push(() => supabase.from("atendimentos").upsert(rows.withReminder));
    if (rows.plain.length) steps.push(() => supabase.from("atendimentos").upsert(rows.plain));
  }
  if (c.deletes.length) steps.push(() => supabase.from("clientes").delete().in("id", c.deletes));
  if (s.deletes.length) steps.push(() => supabase.from("servicos").delete().in("id", s.deletes));
  if (prev.template !== next.template || prev.theme !== next.theme || prev.lembreteAuto !== next.lembreteAuto || prev.lembreteHora !== next.lembreteHora)
    steps.push(() => supabase.from("configuracoes").upsert(
      { mensagem_lembrete: next.template, tema: next.theme, lembrete_auto: next.lembreteAuto, lembrete_hora: next.lembreteHora },
      { onConflict: "user_id" },
    ));
  for (const step of steps) {
    if (current !== generation) return false;
    const { error } = await step();
    if (current !== generation) return false;
    if (error) {
      toast.error(friendly(error.message));
      await loadData();
      return false;
    }
  }
  return true;
}

/** Serializes cloud writes and confirms them before updating the screen. */
export function setState(fn: (s: State) => State): Promise<boolean> {
  const current = generation;
  const task = queue.then(async () => {
    if (current !== generation || !state.loaded) return false;
    const prev = state;
    const next = fn(prev);
    try {
      if (!await persist(prev, next, current) || current !== generation) return false;
      state = next;
      emit();
      return true;
    } catch {
      if (current === generation) toast.error("Não foi possível salvar. Tente novamente.");
      return false;
    }
  });
  queue = task;
  return task;
}

const serverState = empty();
export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => serverState,
  );
}

export const uid = () => crypto.randomUUID();

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Appointment, Client, Service, State } from "./types";

export const DEFAULT_TEMPLATE =
  "Oi, {nome}! 🌸 Passando para lembrar do seu horário de {servico} {dia} às {hora}. Posso confirmar?";

const THEME_KEY = "spaco-theme";

const empty = (): State => ({
  services: [],
  clients: [],
  appointments: [],
  template: DEFAULT_TEMPLATE,
  theme: "light",
  loaded: false,
});

let state: State = empty();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// ---- row mapping (database <-> app) ----
type ClienteRow = { id: string; nome: string; whatsapp: string; data_nascimento: string | null; observacoes: string; consentimento_lgpd: boolean; consentimento_em: string };
type ServicoRow = { id: string; nome: string; duracao_min: number; preco: number };
type AtendRow = { id: string; cliente_id: string; servico_id: string; data: string; horario: string; situacao: string; lembrete_enviado_em: string | null };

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
});
const fromAppt = (a: Appointment) => ({
  id: a.id, cliente_id: a.clientId, servico_id: a.serviceId, data: a.date, horario: a.time,
  situacao: a.status, lembrete_enviado_em: a.lembrete_enviado_em ?? null,
});

/** Loads all of the signed-in user's data. RLS limits every query to her own rows. */
export async function loadData() {
  const [c, s, a, cfg] = await Promise.all([
    supabase.from("clientes").select("*"),
    supabase.from("servicos").select("*").order("created_at"),
    supabase.from("atendimentos").select("*"),
    supabase.from("configuracoes").select("mensagem_lembrete").maybeSingle(),
  ]);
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
    loaded: true,
  };
  emit();
}

export function clearData() {
  state = { ...empty(), theme: state.theme };
  emit();
}

export function initTheme() {
  const t = localStorage.getItem(THEME_KEY);
  if (t === "dark" || t === "light") {
    state = { ...state, theme: t };
    emit();
  }
}

function diff<T extends { id: string }>(prev: T[], next: T[]) {
  const pm = new Map(prev.map((x) => [x.id, x]));
  const nm = new Map(next.map((x) => [x.id, x]));
  const upserts = next.filter((x) => JSON.stringify(pm.get(x.id)) !== JSON.stringify(x));
  const deletes = prev.filter((x) => !nm.has(x.id)).map((x) => x.id);
  return { upserts, deletes };
}

function friendly(msg: string) {
  if (msg.includes("conflito")) return "Esse horário bate com outro atendimento. Escolha outro horário.";
  if (msg.includes("foreign key") || msg.includes("violates")) return "Não foi possível salvar: este item está ligado a outros registros.";
  return "Não foi possível salvar. Verifique a internet e tente de novo.";
}

async function persist(prev: State, next: State) {
  const c = diff(prev.clients, next.clients);
  const s = diff(prev.services, next.services);
  const a = diff(prev.appointments, next.appointments);
  const steps: (() => PromiseLike<{ error: { message: string } | null }>)[] = [];
  if (a.deletes.length) steps.push(() => supabase.from("atendimentos").delete().in("id", a.deletes));
  if (c.upserts.length) steps.push(() => supabase.from("clientes").upsert(c.upserts.map(fromClient)));
  if (s.upserts.length) steps.push(() => supabase.from("servicos").upsert(s.upserts.map(fromService)));
  if (a.upserts.length) steps.push(() => supabase.from("atendimentos").upsert(a.upserts.map(fromAppt)));
  if (c.deletes.length) steps.push(() => supabase.from("clientes").delete().in("id", c.deletes));
  if (s.deletes.length) steps.push(() => supabase.from("servicos").delete().in("id", s.deletes));
  if (prev.template !== next.template)
    steps.push(() => supabase.from("configuracoes").upsert({ mensagem_lembrete: next.template }, { onConflict: "user_id" }));
  for (const step of steps) {
    const { error } = await step();
    if (error) {
      toast.error(friendly(error.message));
      await loadData();
      return;
    }
  }
}

/** Updates the screen immediately, then saves the changes to the cloud. */
export function setState(fn: (s: State) => State) {
  const prev = state;
  state = fn(prev);
  if (prev.theme !== state.theme) localStorage.setItem(THEME_KEY, state.theme);
  emit();
  void persist(prev, state);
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

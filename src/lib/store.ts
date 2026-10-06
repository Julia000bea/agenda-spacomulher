import { useSyncExternalStore } from "react";
import type { State } from "./types";
import { addDays, isoDate } from "./schedule";

const KEY = "estetica-proto-v1";
export const DEFAULT_TEMPLATE =
  "Oi, {nome}! 🌸 Passando para lembrar do seu horário de {servico} {dia} às {hora}. Posso confirmar?";

function seed(): State {
  const t = isoDate(new Date());
  return {
    template: DEFAULT_TEMPLATE,
    theme: "light",
    services: [
      { id: "s1", name: "Limpeza de pele", duration: 60, price: 180 },
      { id: "s2", name: "Design de sobrancelhas", duration: 30, price: 70 },
      { id: "s3", name: "Drenagem linfática", duration: 50, price: 150 },
      { id: "s4", name: "Peeling químico", duration: 45, price: 220 },
    ],
    clients: [
      { id: "c1", name: "Mariana Costa", phone: "(51) 99812-3344", birth: "1990-04-12", notes: "Alergia a ácido salicílico" },
      { id: "c2", name: "Fernanda Lima", phone: "(51) 98123-4567", birth: "1985-09-30", notes: "" },
      { id: "c3", name: "Patrícia Souza", phone: "(51) 99654-7788", birth: "1995-01-22", notes: "Gestante — evitar peeling" },
      { id: "c4", name: "Juliana Alves", phone: "(51) 98877-1122", birth: "1988-11-05", notes: "" },
    ],
    appointments: [
      { id: "a1", clientId: "c1", serviceId: "s1", date: t, time: "09:00", status: "concluido" },
      { id: "a2", clientId: "c2", serviceId: "s2", date: t, time: "10:30", status: "agendado" },
      { id: "a3", clientId: "c3", serviceId: "s3", date: t, time: "14:00", status: "agendado" },
      { id: "a4", clientId: "c4", serviceId: "s4", date: t, time: "16:00", status: "cancelado" },
      { id: "a5", clientId: "c2", serviceId: "s3", date: addDays(t, 1), time: "09:30", status: "agendado" },
      { id: "a6", clientId: "c1", serviceId: "s2", date: addDays(t, 1), time: "11:00", status: "agendado" },
      { id: "a7", clientId: "c1", serviceId: "s2", date: addDays(t, -20), time: "15:00", status: "concluido" },
    ],
  };
}

let state: State | null = null;
const listeners = new Set<() => void>();

function load(): State {
  if (state) return state;
  try {
    const raw = localStorage.getItem(KEY);
    state = raw ? (JSON.parse(raw) as State) : seed();
  } catch {
    state = seed();
  }
  return state;
}

export function setState(fn: (s: State) => State) {
  state = fn(load());
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

export function resetData() {
  setState(() => seed());
}

const serverState = seed();
export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    load,
    () => serverState,
  );
}

export const uid = () => Math.random().toString(36).slice(2, 10);

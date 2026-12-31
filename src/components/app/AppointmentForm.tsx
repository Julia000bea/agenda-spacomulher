import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { setState, uid, useStore } from "@/lib/store";
import { brl, findConflict, fromMin, toMin } from "@/lib/schedule";
import type { Appointment } from "@/lib/types";
import { Btn, ErrorMsg, Field, NotesBadge } from "./ui";
import { toast } from "sonner";
import { Sparkles } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { freeSlots } from "@/lib/free-slots";
import { suggestTimes, type Suggestion } from "@/lib/suggest.functions";

export function AppointmentForm({
  open,
  onOpenChange,
  editing,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing?: Appointment | null;
  defaultDate: string;
}) {
  const s = useStore();
  const [clientId, setClientId] = useState(editing?.clientId ?? "");
  const [serviceId, setServiceId] = useState(editing?.serviceId ?? "");
  const [date, setDate] = useState(editing?.date ?? defaultDate);
  const [time, setTime] = useState(editing?.time ?? "09:00");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null);
  const callSuggest = useServerFn(suggestTimes);

  const client = s.clients.find((c) => c.id === clientId);

  async function suggest() {
    if (!serviceId) return setError("Escolha o serviço para sugerir horários.");
    if (!date) return setError("Informe a data.");
    const others = s.appointments.filter((a) => a.id !== editing?.id);
    const free = freeSlots(others, s.services, date, serviceId);
    const sv = s.services.find((v) => v.id === serviceId)!;
    if (!free.length) return setSuggestions([]);
    const busy = others
      .filter((a) => a.date === date && a.status !== "cancelado")
      .map((a) => ({ start: a.time, end: fromMin(toMin(a.time) + (s.services.find((v) => v.id === a.serviceId)?.duration ?? 0)) }));
    setLoading(true);
    setSuggestions(null);
    try {
      const r = await callSuggest({ data: { date, serviceName: sv.name, duration: sv.duration, busy, free } });
      if ("error" in r) setError(r.error);
      else setSuggestions(r.suggestions);
    } catch {
      setError("Não foi possível gerar sugestões. Verifique a internet e tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return setError("Escolha a cliente.");
    if (!serviceId) return setError("Escolha o serviço.");
    if (!date || !time) return setError("Informe data e horário.");
    const conflict = findConflict(s.appointments, s.services, { date, time, serviceId, id: editing?.id });
    if (conflict) {
      const c = s.clients.find((x) => x.id === conflict.clientId)?.name ?? "outra cliente";
      const sv = s.services.find((x) => x.id === conflict.serviceId);
      const end = fromMin(toMin(conflict.time) + (sv?.duration ?? 0));
      return setError(`Esse horário bate com ${c} (${conflict.time}–${end}). Escolha outro horário.`);
    }
    const saved = await setState((st) => ({
      ...st,
      appointments: editing
        ? st.appointments.map((a) => (a.id === editing.id ? { ...a, clientId, serviceId, date, time, lembrete_enviado_em: a.date === date && a.time === time && a.serviceId === serviceId && a.clientId === clientId ? (a.lembrete_enviado_em ?? null) : null } : a))
        : [...st.appointments, { id: uid(), clientId, serviceId, date, time, status: "agendado" }],
    }));
    if (!saved) return;
    toast.success(editing ? "Atendimento remarcado" : "Atendimento marcado");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{editing ? "Remarcar" : "Novo atendimento"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" onChange={() => setError("")}>
          <Field label="Cliente">
            <select className="field" value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">Selecione…</option>
              {[...s.clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          {client && <NotesBadge notes={client.notes} full />}
          {s.clients.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhuma cliente ainda. <Link to="/clientes" className="font-semibold text-primary">Cadastrar</Link>
            </p>
          )}
          <Field label="Serviço">
            <select className="field" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
              <option value="">Selecione…</option>
              {s.services.map((v) => (
                <option key={v.id} value={v.id}>{v.name} · {v.duration} min · {brl(v.price)}</option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Data">
              <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Horário">
              <input type="time" step={300} className="field" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          <div className="space-y-2 rounded-xl bg-secondary/60 p-3">
            <Btn type="button" variant="soft" className="w-full py-2" disabled={loading} onClick={suggest}>
              <Sparkles className="h-4 w-4" /> {loading ? "Analisando a agenda…" : "Sugerir horários livres"}
            </Btn>
            {suggestions?.length === 0 && <p className="text-sm text-muted-foreground">Nenhum horário livre para esse serviço nesse dia (08:00–19:00, sem horários que já passaram).</p>}
            {suggestions?.map((sg) => (
              <button key={sg.time} type="button" onClick={() => setTime(sg.time)}
                className={`block w-full rounded-lg border bg-card p-2 text-left text-sm ${time === sg.time ? "border-primary" : ""}`}>
                <span className="font-display font-semibold">{sg.time}</span> <span className="text-muted-foreground">— {sg.reason}</span>
              </button>
            ))}
          </div>
          <ErrorMsg>{error}</ErrorMsg>
          <Btn type="submit" className="w-full py-3">{editing ? "Salvar novo horário" : "Marcar"}</Btn>
        </form>
      </DialogContent>
    </Dialog>
  );
}

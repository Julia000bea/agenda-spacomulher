import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { setState, uid, useStore } from "@/lib/store";
import { brl, findConflict, fromMin, toMin } from "@/lib/schedule";
import type { Appointment } from "@/lib/types";
import { Btn, ErrorMsg, Field, NotesBadge } from "./ui";
import { toast } from "sonner";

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

  const client = s.clients.find((c) => c.id === clientId);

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
          <ErrorMsg>{error}</ErrorMsg>
          <Btn type="submit" className="w-full py-3">{editing ? "Salvar novo horário" : "Marcar"}</Btn>
        </form>
      </DialogContent>
    </Dialog>
  );
}

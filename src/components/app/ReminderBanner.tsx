import { useState } from "react";
import { Bell, CheckCircle2, MessageCircle, Undo2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { setState, useStore } from "@/lib/store";
import { dayLabel, fillTemplate, hhmm, pendingCount, reminderTargets, waLink } from "@/lib/schedule";

export function markReminder(id: string, value: string | null) {
  setState((st) => ({
    ...st,
    appointments: st.appointments.map((a) => (a.id === id ? { ...a, lembrete_enviado_em: value } : a)),
  }));
}

export function ReminderBanner({ today }: { today: string }) {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const list = reminderTargets(s.appointments, today);
  if (!list) return null;
  const n = pendingCount(list);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          n > 0
            ? "mb-6 flex w-full items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-left text-sm font-semibold text-primary-foreground shadow-sm"
            : "mb-6 flex w-full items-center gap-2 rounded-2xl border border-dashed px-4 py-2.5 text-left text-sm text-muted-foreground"
        }
      >
        {n > 0 ? <Bell className="h-5 w-5 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
        <span className="flex-1">
          {n > 0
            ? `Você tem ${n} ${n === 1 ? "lembrete" : "lembretes"} para enviar hoje`
            : "Todos os lembretes já foram enviados ✓"}
        </span>
        {n > 0 && <span className="text-xs opacity-80">Ver</span>}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Lembretes</DialogTitle>
          </DialogHeader>
          <ul className="space-y-3">
            {list.map((a) => {
              const c = s.clients.find((x) => x.id === a.clientId);
              const v = s.services.find((x) => x.id === a.serviceId);
              const [y, m, d] = a.date.split("-");
              const msg = fillTemplate(s.template, {
                nome: c?.name.split(" ")[0] ?? "",
                servico: v?.name ?? "",
                dia: dayLabel(a.date, today),
                hora: a.time,
              });
              return (
                <li key={a.id} className="rounded-2xl border bg-card p-3">
                  <p className="font-bold">{c?.name ?? "Cliente removida"}</p>
                  <p className="text-sm text-muted-foreground">
                    {v?.name} · {d}/{m}/{y} às {a.time}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {a.lembrete_enviado_em ? (
                      <>
                        <span className="chip bg-success text-success-foreground">
                          Enviado às {hhmm(a.lembrete_enviado_em)}
                        </span>
                        <button
                          type="button"
                          onClick={() => markReminder(a.id, null)}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted"
                        >
                          <Undo2 className="h-3.5 w-3.5" /> Desfazer
                        </button>
                      </>
                    ) : (
                      c && (
                        <a
                          href={waLink(c.phone, msg)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => markReminder(a.id, new Date().toISOString())}
                          className="inline-flex items-center gap-1.5 rounded-full bg-whats px-3 py-2 text-sm font-semibold text-primary-foreground"
                        >
                          <MessageCircle className="h-4 w-4" /> Lembrete
                        </a>
                      )
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}

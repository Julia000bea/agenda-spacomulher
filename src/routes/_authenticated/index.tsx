import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus, MessageCircle, Check, CalendarClock, X, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { setState, useStore } from "@/lib/store";
import { addDays, brl, dayLabel, fillTemplate, findConflict, fromMin, isoDate, toMin, waLink } from "@/lib/schedule";
import type { Appointment, Status } from "@/lib/types";
import { AppointmentForm } from "@/components/app/AppointmentForm";
import { Btn, NotesBadge, StatusChip } from "@/components/app/ui";
import { ConfirmButton } from "@/components/app/ConfirmButton";
import { ReminderBanner, markReminder } from "@/components/app/ReminderBanner";
import { cn } from "@/lib/utils";
import { LOGO_URL } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
      { title: "Agenda do dia — Spaço Mulher" },
      { name: "description", content: "Atendimentos do dia, valor previsto e lembretes por WhatsApp." },
      { property: "og:title", content: "Agenda do dia — Spaço Mulher" },
      { property: "og:description", content: "Atendimentos do dia, valor previsto e lembretes por WhatsApp." },
    ],
  }),
  component: Agenda,
});

function Agenda() {
  const s = useStore();
  const today = isoDate(new Date());
  const [date, setDate] = useState(today);
  const [form, setForm] = useState<{ open: boolean; editing: Appointment | null; key: number }>({
    open: false,
    editing: null,
    key: 0,
  });

  const list = s.appointments.filter((a) => a.date === date).sort((a, b) => a.time.localeCompare(b.time));
  const active = list.filter((a) => a.status !== "cancelado");
  const total = active.reduce((sum, a) => sum + (s.services.find((v) => v.id === a.serviceId)?.price ?? 0), 0);

  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const pretty = new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  async function setStatus(a: Appointment, status: Status) {
    if (status === "agendado" && a.status === "cancelado") {
      const c = findConflict(s.appointments, s.services, { ...a });
      if (c) {
        const name = s.clients.find((x) => x.id === c.clientId)?.name;
        toast.error(`Não dá para reativar: o horário agora está ocupado por ${name} às ${c.time}. Remarque para outro horário.`);
        return;
      }
    }
    const saved = await setState((st) => ({ ...st, appointments: st.appointments.map((x) => (x.id === a.id ? { ...x, status } : x)) }));
    if (!saved) return;
    toast.success({ concluido: "Marcado como concluído", cancelado: "Atendimento cancelado", agendado: "Atendimento reativado" }[status]);
  }

  const open = (editing: Appointment | null) => setForm((f) => ({ open: true, editing, key: f.key + 1 }));

  return (
    <div>
      <div className="mb-5 flex flex-col items-center text-center">
        <img src={LOGO_URL} alt="Logo Spaço Mulher" className="h-16 w-16 rounded-full object-cover shadow-md sm:h-20 sm:w-20 md:h-24 md:w-24" />
        <p className="mt-2 font-display text-base font-semibold uppercase tracking-[0.14em] text-primary sm:text-lg">
          Spaço<span className="font-light">Mulher</span>
        </p>
        <p className="mt-1 rounded-sm bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-primary-foreground sm:px-2 sm:text-[10px] sm:tracking-[0.24em]">
          Estética corporal e facial
        </p>
      </div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <button aria-label="Dia anterior" onClick={() => setDate(addDays(date, -1))} className="rounded-full p-2.5 hover:bg-muted">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="text-center">
          <h1 className="text-2xl font-semibold capitalize">{date === today ? "Hoje" : dayLabel(date, today) === "amanhã" ? "Amanhã" : pretty.split(",")[0]}</h1>
          <p className="text-sm text-muted-foreground">{pretty}</p>
        </div>
        <button aria-label="Próximo dia" onClick={() => setDate(addDays(date, 1))} className="rounded-full p-2.5 hover:bg-muted">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      {date !== today && (
        <div className="mb-4 text-center">
          <Btn variant="soft" className="py-1.5" onClick={() => setDate(today)}>Voltar para hoje</Btn>
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-secondary p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-secondary-foreground/70">Atendimentos</p>
          <p className="font-display text-3xl font-semibold text-secondary-foreground">{active.length}</p>
        </div>
        <div className="rounded-2xl bg-accent p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent-foreground/70">Previsto</p>
          <p className="font-display text-3xl font-semibold text-accent-foreground">{brl(total)}</p>
        </div>
      </div>

      <ReminderBanner today={today} />

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
          <p className="font-display text-lg">Dia livre por enquanto</p>
          <p className="text-sm">Toque em “Marcar” para adicionar um atendimento.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((a) => {
            const c = s.clients.find((x) => x.id === a.clientId);
            const v = s.services.find((x) => x.id === a.serviceId);
            const end = fromMin(toMin(a.time) + (v?.duration ?? 0));
            const msg = fillTemplate(s.template, {
              nome: c?.name.split(" ")[0] ?? "",
              servico: v?.name ?? "",
              dia: dayLabel(a.date, today),
              hora: a.time,
            });
            return (
              <li key={a.id} className={cn("rounded-2xl border bg-card p-4 shadow-sm", a.status === "cancelado" && "opacity-60")}>
                <div className="flex gap-4">
                  <div className="w-14 shrink-0 text-center">
                    <p className="font-display text-lg font-semibold">{a.time}</p>
                    <p className="text-xs text-muted-foreground">{end}</p>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold">{c?.name ?? "Cliente removida"}</p>
                      <StatusChip status={a.status} />
                      {a.lembrete_enviado_em && a.status === "agendado" && (
                        <span className="chip bg-success text-success-foreground">
                          {a.lembrete_via === "automatico" ? "Lembrete enviado ✓ auto" : "Lembrete enviado"}
                        </span>
                      )}
                      {!a.lembrete_enviado_em && a.lembrete_erro && a.status === "agendado" && (
                        <span className="chip bg-destructive/10 text-destructive" title={a.lembrete_erro}>Lembrete não enviado</span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {v?.name} · {v?.duration} min · {brl(v?.price ?? 0)}
                    </p>
                    {c && <NotesBadge notes={c.notes} />}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                  {a.status === "agendado" && c && (
                    <a
                      href={waLink(c.phone, msg)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => markReminder(a.id, new Date().toISOString())}
                      className="inline-flex items-center gap-1.5 rounded-full bg-whats px-3 py-2 text-sm font-semibold text-primary-foreground"
                    >
                      <MessageCircle className="h-4 w-4" /> Lembrete
                    </a>
                  )}
                  {a.status === "agendado" && (
                    <>
                      <Btn variant="soft" className="px-3 py-2" onClick={() => setStatus(a, "concluido")}>
                        <Check className="h-4 w-4" /> Concluir
                      </Btn>
                      <Btn variant="ghost" className="px-3 py-2" onClick={() => open(a)}>
                        <CalendarClock className="h-4 w-4" /> Remarcar
                      </Btn>
                      <ConfirmButton onConfirm={() => setStatus(a, "cancelado")} confirmLabel="Confirmar cancelamento">
                        <X className="h-4 w-4" /> Cancelar
                      </ConfirmButton>
                    </>
                  )}
                  {a.status !== "agendado" && (
                    <Btn variant="ghost" className="px-3 py-2" onClick={() => setStatus(a, "agendado")}>
                      <RotateCcw className="h-4 w-4" /> {a.status === "cancelado" ? "Reativar" : "Desfazer conclusão"}
                    </Btn>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Btn
        onClick={() => open(null)}
        className="fixed bottom-20 right-4 z-20 px-5 py-3.5 shadow-lg md:static md:mt-6 md:w-full"
      >
        <Plus className="h-5 w-5" /> Marcar
      </Btn>

      <AppointmentForm
        key={form.key}
        open={form.open}
        onOpenChange={(o) => setForm((f) => ({ ...f, open: o }))}
        editing={form.editing}
        defaultDate={date}
      />
    </div>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { setState, uid, useStore } from "@/lib/store";
import { brl, durationConflicts, parsePrice } from "@/lib/schedule";
import type { Service } from "@/lib/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Btn, ErrorMsg, Field, PageTitle } from "@/components/app/ui";
import { ConfirmButton } from "@/components/app/ConfirmButton";

export const Route = createFileRoute("/_authenticated/servicos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
      { title: "Serviços — Spaço Mulher" },
      { name: "description", content: "Catálogo de serviços com duração e preço." },
      { property: "og:title", content: "Serviços — Spaço Mulher" },
      { property: "og:description", content: "Catálogo de serviços com duração e preço." },
    ],
  }),
  component: Servicos,
});

function Servicos() {
  const s = useStore();
  const [editing, setEditing] = useState<Service | "new" | null>(null);

  async function remove(v: Service) {
    const used = s.appointments.filter((a) => a.serviceId === v.id).length;
    if (used) { toast.error(`“${v.name}” está em ${used} agendamento(s) e não pode ser excluído.`); return; }
    const saved = await setState((st) => ({ ...st, services: st.services.filter((x) => x.id !== v.id) }));
    if (!saved) return;
    toast.success("Serviço excluído");
  }

  return (
    <div>
      <PageTitle action={<Btn onClick={() => setEditing("new")}><Plus className="h-4 w-4" /> Novo</Btn>}>Serviços</PageTitle>
      <ul className="space-y-3">
        {s.services.map((v) => {
          const used = s.appointments.some((a) => a.serviceId === v.id);
          return (
            <li key={v.id} className="flex items-center gap-3 rounded-2xl border bg-card p-4">
              <div className="min-w-0 flex-1">
                <p className="font-bold">{v.name}</p>
                <p className="text-sm text-muted-foreground">{v.duration} min · {brl(v.price)}</p>
              </div>
              <button aria-label="Editar" onClick={() => setEditing(v)} className="rounded-full p-2 text-muted-foreground hover:bg-muted">
                <Pencil className="h-4 w-4" />
              </button>
              {used ? (
                <button aria-label="Excluir" onClick={() => remove(v)} className="rounded-full p-2 text-muted-foreground/50">
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : (
                <ConfirmButton onConfirm={() => remove(v)} confirmLabel="Excluir?" className="px-2.5">
                  <Trash2 className="h-4 w-4" />
                </ConfirmButton>
              )}
            </li>
          );
        })}
      </ul>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">{editing === "new" ? "Novo serviço" : "Editar serviço"}</DialogTitle>
          </DialogHeader>
          {editing && <ServiceForm service={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ServiceForm({ service, onDone }: { service?: Service | undefined; onDone: () => void }) {
  const s = useStore();
  const [name, setName] = useState(service?.name ?? "");
  const [duration, setDuration] = useState(String(service?.duration ?? 60));
  const [price, setPrice] = useState(String(service?.price ?? ""));
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const d = Number(duration);
    const p = parsePrice(price);
    if (!name.trim()) return setError("Informe o nome do serviço.");
    if (!Number.isInteger(d) || d < 5 || d > 600) return setError("Duração deve ser entre 5 e 600 minutos.");
    if (!Number.isFinite(p) || p < 0) return setError("Informe um preço válido, ex.: 150 ou 150,50.");
    if (service && d !== service.duration) {
      const clash = durationConflicts(s.appointments, s.services, service.id, d);
      if (clash.length) {
        const [y, m, day] = clash[0]!.date.split("-");
        return setError(`Com ${d} min, ${clash.length === 1 ? "um atendimento passaria" : `${clash.length} atendimentos passariam`} a bater com outro horário (ex.: ${day}/${m}/${y} às ${clash[0]!.time}). Remarque antes de mudar a duração.`);
      }
    }
    const data = { id: service?.id ?? uid(), name: name.trim(), duration: d, price: p };
    const saved = await setState((st) => ({
      ...st,
      services: service ? st.services.map((x) => (x.id === data.id ? data : x)) : [...st.services, data],
    }));
    if (!saved) return;
    toast.success("Serviço salvo");
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4" onChange={() => setError("")}>
      <Field label="Nome"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Duração (min)"><input className="field" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} /></Field>
        <Field label="Preço (R$)"><input className="field" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
      </div>
      <ErrorMsg>{error}</ErrorMsg>
      <Btn type="submit" className="w-full py-3">Salvar</Btn>
    </form>
  );
}

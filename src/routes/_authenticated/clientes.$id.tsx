import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { setState, useStore } from "@/lib/store";
import { slugify } from "@/lib/schedule";
import { ClientForm } from "@/components/app/ClientForm";
import { ConfirmButton } from "@/components/app/ConfirmButton";
import { Btn, StatusChip } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/clientes/$id")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
      { title: "Ficha da cliente — Spaço Mulher" },
      { name: "description", content: "Dados, observações e histórico de procedimentos da cliente." },
      { property: "og:title", content: "Ficha da cliente — Spaço Mulher" },
      { property: "og:description", content: "Dados, observações e histórico de procedimentos." },
    ],
  }),
  component: Ficha,
});

function Ficha() {
  const { id } = Route.useParams();
  const s = useStore();
  const nav = useNavigate();
  const c = s.clients.find((x) => x.id === id);
  if (!c) return <p className="py-10 text-center text-muted-foreground">Cliente não encontrada. <Link to="/clientes" className="text-primary">Voltar</Link></p>;

  const history = s.appointments
    .filter((a) => a.clientId === id)
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

  async function remove() {
    const saved = await setState((st) => ({
      ...st,
      clients: st.clients.filter((x) => x.id !== id),
      appointments: st.appointments.filter((a) => a.clientId !== id),
    }));
    if (!saved) return;
    toast.success("Cliente excluída");
    nav({ to: "/clientes" });
  }

  function exportData() {
    if (!c) return;
    const data = {
      exportado_em: new Date().toISOString(),
      cliente: {
        nome: c.name,
        whatsapp: c.phone,
        data_nascimento: c.birth || null,
        observacoes: c.notes,
        consentimento_lgpd: c.consent,
        consentimento_em: c.consentAt,
      },
      atendimentos: history.map((a) => ({
        data: a.date,
        horario: a.time,
        servico: s.services.find((v) => v.id === a.serviceId)?.name ?? "",
        situacao: a.status,
        lembrete_enviado_em: a.lembrete_enviado_em ?? null,
      })),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `dados-${slugify(c.name)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Revogar só depois: no Safari/iPhone revogar na hora cancela o download.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    toast.success("Arquivo com os dados baixado");
  }

  return (
    <div className="space-y-6">
      <Link to="/clientes" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground">
        <ArrowLeft className="h-4 w-4" /> Clientes
      </Link>
      <h1 className="text-3xl font-semibold">{c.name}</h1>
      <section className="rounded-2xl border bg-card p-4">
        <ClientForm key={c.id} client={c} onDone={() => {}} />
      </section>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Histórico</h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum procedimento ainda.</p>
        ) : (
          <ul className="divide-y rounded-2xl border bg-card">
            {history.map((a) => {
              const [y, m, d] = a.date.split("-");
              return (
                <li key={a.id} className="flex items-center justify-between gap-3 p-3.5">
                  <div>
                    <p className="font-semibold">{s.services.find((v) => v.id === a.serviceId)?.name}</p>
                    <p className="text-sm text-muted-foreground">{d}/{m}/{y} · {a.time}</p>
                  </div>
                  <StatusChip status={a.status} />
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap gap-2">
      <Btn variant="soft" className="px-3 py-2" onClick={exportData}>
        <Download className="h-4 w-4" /> Exportar dados
      </Btn>
      <ConfirmButton onConfirm={remove} confirmLabel="Excluir cliente e histórico?">
        <Trash2 className="h-4 w-4" /> Excluir cliente
      </ConfirmButton>
      </div>
    </div>
  );
}

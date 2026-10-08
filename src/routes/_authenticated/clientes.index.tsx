import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Search, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClientForm } from "@/components/app/ClientForm";
import { Btn, NotesBadge, PageTitle } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/clientes/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
      { title: "Clientes — Spaço Mulher" },
      { name: "description", content: "Cadastro de clientes com observações de alergias e histórico." },
      { property: "og:title", content: "Clientes — Spaço Mulher" },
      { property: "og:description", content: "Cadastro de clientes com observações de alergias e histórico." },
    ],
  }),
  component: Clientes,
});

function Clientes() {
  const s = useStore();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const term = q.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  const list = s.clients
    .filter((c) => !term || c.name.toLowerCase().includes(term) || (digits && c.phone.replace(/\D/g, "").includes(digits)))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div>
      <PageTitle action={<Btn onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Nova</Btn>}>Clientes</PageTitle>
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input className="field pl-9" placeholder="Buscar por nome ou telefone" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">Nenhuma cliente encontrada.</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {list.map((c) => (
            <li key={c.id}>
              <Link to="/clientes/$id" params={{ id: c.id }} className="flex items-center gap-3 p-4 hover:bg-muted">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary font-display font-semibold text-secondary-foreground">
                  {c.name[0]}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-bold">{c.name}</p>
                  <p className="text-sm text-muted-foreground">{c.phone}</p>
                  <NotesBadge notes={c.notes} />
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-2xl">
          <DialogHeader><DialogTitle className="font-display text-2xl">Nova cliente</DialogTitle></DialogHeader>
          {open && <ClientForm onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

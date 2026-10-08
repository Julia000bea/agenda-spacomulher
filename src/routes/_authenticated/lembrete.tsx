import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { DEFAULT_TEMPLATE, resetData, setState, useStore } from "@/lib/store";
import { fillTemplate } from "@/lib/schedule";
import { Btn, ErrorMsg, PageTitle } from "@/components/app/ui";
import { ConfirmButton } from "@/components/app/ConfirmButton";

export const Route = createFileRoute("/_authenticated/lembrete")({
  head: () => ({
    meta: [
      { title: "Mensagem de lembrete — Spaço Mulher" },
      { name: "description", content: "Edite o texto do lembrete enviado pelo WhatsApp." },
      { property: "og:title", content: "Mensagem de lembrete — Spaço Mulher" },
      { property: "og:description", content: "Edite o texto do lembrete enviado pelo WhatsApp." },
    ],
  }),
  component: Lembrete,
});

const TAGS = ["{nome}", "{servico}", "{dia}", "{hora}"];

function Lembrete() {
  const s = useStore();
  const [text, setText] = useState(s.template);
  const [error, setError] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);

  function insert(tag: string) {
    const el = ref.current;
    const pos = el?.selectionStart ?? text.length;
    const next = text.slice(0, pos) + tag + text.slice(el?.selectionEnd ?? pos);
    setText(next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos + tag.length, pos + tag.length);
    });
  }

  function save() {
    if (!text.trim()) return setError("A mensagem não pode ficar vazia.");
    setState((st) => ({ ...st, template: text }));
    toast.success("Mensagem salva");
  }

  return (
    <div className="space-y-5">
      <PageTitle>Lembrete</PageTitle>
      <p className="text-sm text-muted-foreground">
        Esse texto é usado no botão “Lembrete” de cada atendimento. Toque nos campos para inseri-los.
      </p>
      <div className="flex flex-wrap gap-2">
        {TAGS.map((t) => (
          <button key={t} onClick={() => insert(t)} className="chip bg-secondary py-1.5 text-sm text-secondary-foreground">
            {t}
          </button>
        ))}
      </div>
      <textarea ref={ref} className="field min-h-32" value={text} onChange={(e) => { setError(""); setText(e.target.value); }} />
      <ErrorMsg>{error}</ErrorMsg>
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Prévia</p>
        <div className="max-w-sm rounded-2xl rounded-tr-sm bg-success p-3.5 text-sm text-success-foreground">
          {fillTemplate(text, { nome: "Mariana", servico: "Limpeza de pele", dia: "amanhã", hora: "14:00" })}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Btn onClick={save}>Salvar mensagem</Btn>
        <Btn variant="ghost" onClick={() => setText(DEFAULT_TEMPLATE)}>Restaurar padrão</Btn>
      </div>
      <div className="border-t pt-5">
        <p className="mb-2 text-sm text-muted-foreground">Protótipo: os dados ficam salvos só neste aparelho.</p>
        <ConfirmButton onConfirm={() => { resetData(); setText(DEFAULT_TEMPLATE); toast.success("Dados de exemplo restaurados"); }} confirmLabel="Apagar tudo e restaurar?">
          Restaurar dados de exemplo
        </ConfirmButton>
      </div>
    </div>
  );
}

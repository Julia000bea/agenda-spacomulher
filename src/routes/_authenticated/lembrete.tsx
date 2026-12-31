import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, CircleAlert, Loader2, Send } from "lucide-react";
import { DEFAULT_TEMPLATE, setState, useStore } from "@/lib/store";
import { fillTemplate } from "@/lib/schedule";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Btn, ErrorMsg, Field, PageTitle } from "@/components/app/ui";

export const Route = createFileRoute("/_authenticated/lembrete")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
      { title: "Mensagem de lembrete — Spaço Mulher" },
      { name: "description", content: "Edite o texto do lembrete enviado pelo WhatsApp." },
      { property: "og:title", content: "Mensagem de lembrete — Spaço Mulher" },
      { property: "og:description", content: "Edite o texto do lembrete enviado pelo WhatsApp." },
    ],
  }),
  component: Lembrete,
});

const TAGS = ["{nome}", "{servico}", "{dia}", "{hora}"];
const HORAS = Array.from({ length: 15 }, (_, i) => i + 6); // 6h às 20h

/** Texto do modelo aprovado no WhatsApp (igual ao cadastrado na YCloud), só para mostrar a prévia. */
const MODELO_AUTO =
  "Oi, {nome}! 🌸 Passando para lembrar do seu horário de {servico} no dia {dia}, às {hora}. Pedimos, por gentileza, que chegue no horário agendado. A pontualidade é muito importante para que possamos respeitar a agenda de todas as clientes e oferecer a cada uma um atendimento tranquilo, com toda a qualidade, atenção e dedicação que merece.\nContamos com sua compreensão.\nSerá um prazer receber você!";

type Conexao = "carregando" | "ok" | "pendente" | "erro";

function EnvioAutomatico() {
  const s = useStore();
  const [conexao, setConexao] = useState<Conexao>("carregando");
  const [telefone, setTelefone] = useState("");
  const [testando, setTestando] = useState(false);

  useEffect(() => {
    let vivo = true;
    supabase.functions
      .invoke("enviar-lembretes", { body: { acao: "status" } })
      .then(({ data, error }) => {
        if (!vivo) return;
        setConexao(error ? "erro" : data?.configurado ? "ok" : "pendente");
      });
    return () => { vivo = false; };
  }, []);

  async function alternar(ligado: boolean) {
    const ok = await setState((st) => ({ ...st, lembreteAuto: ligado }));
    if (ok) toast.success(ligado ? `Envio automático ligado: a partir das ${s.lembreteHora}h do dia anterior` : "Envio automático desligado");
  }

  async function mudarHora(hora: number) {
    const ok = await setState((st) => ({ ...st, lembreteHora: hora }));
    if (ok) toast.success(`Lembretes a partir das ${hora}h`);
  }

  async function testar() {
    if (telefone.replace(/\D/g, "").length < 10) {
      toast.error("Digite um celular com DDD.");
      return;
    }
    setTestando(true);
    const { data, error } = await supabase.functions.invoke("enviar-lembretes", { body: { acao: "teste", telefone } });
    setTestando(false);
    if (error || !data?.ok) toast.error(data?.erro ?? "Não foi possível enviar o teste.");
    else toast.success("Mensagem de teste enviada! Confira o WhatsApp.");
  }

  const podeLigar = conexao === "ok";

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold">Envio automático pelo WhatsApp</h2>
          <p className="text-sm text-muted-foreground">
            Na véspera de cada atendimento, o lembrete sai sozinho pelo número da clínica.
          </p>
        </div>
        <Switch
          checked={s.lembreteAuto}
          disabled={!podeLigar && !s.lembreteAuto}
          onCheckedChange={(v) => void alternar(v)}
          aria-label="Enviar lembretes automaticamente"
          className="mt-1"
        />
      </div>

      {conexao === "carregando" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Verificando conexão…</p>
      )}
      {conexao === "ok" && (
        <p className="flex items-center gap-2 text-sm font-semibold text-success-foreground">
          <span className="chip bg-success text-success-foreground"><CheckCircle2 className="h-3.5 w-3.5" /> WhatsApp conectado</span>
        </p>
      )}
      {(conexao === "pendente" || conexao === "erro") && (
        <p className="flex items-start gap-2 rounded-xl bg-alert px-3 py-2 text-sm text-alert-foreground">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          {conexao === "pendente"
            ? "Ainda falta conectar o WhatsApp da clínica (YCloud). Enquanto isso, use o botão manual de lembrete."
            : "Não foi possível verificar a conexão agora. Tente recarregar a página."}
        </p>
      )}

      <Field label="Enviar a partir de" hint="Para os atendimentos do dia seguinte. Atendimentos marcados depois desse horário recebem o lembrete na próxima hora, até as 20h.">
        <select
          className="field"
          value={s.lembreteHora}
          onChange={(e) => void mudarHora(Number(e.target.value))}
        >
          {HORAS.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
        </select>
      </Field>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Mensagem automática (aprovada pelo WhatsApp)</p>
        <div className="max-w-sm whitespace-pre-line rounded-2xl rounded-tr-sm bg-success p-3.5 text-sm text-success-foreground">
          {fillTemplate(MODELO_AUTO, { nome: "Mariana", servico: "Limpeza de pele", dia: "07/01 (quinta-feira)", hora: "14:00" })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Esse texto fica fixo porque precisa ser aprovado pelo WhatsApp. Para mudar, é preciso aprovar um modelo novo.
        </p>
      </div>

      {podeLigar && (
        <div className="space-y-2 border-t pt-4">
          <p className="text-sm font-semibold">Testar</p>
          <div className="flex flex-wrap gap-2">
            <input
              className="field max-w-[14rem]"
              inputMode="tel"
              placeholder="(49) 99999-9999"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              aria-label="Celular para o teste"
            />
            <Btn variant="soft" onClick={() => void testar()} disabled={testando}>
              {testando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Enviar teste
            </Btn>
          </div>
          <p className="text-xs text-muted-foreground">Manda um lembrete de exemplo para esse número (custa cerca de R$ 0,04).</p>
        </div>
      )}
    </section>
  );
}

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

  async function save() {
    if (!text.trim()) return setError("A mensagem não pode ficar vazia.");
    const saved = await setState((st) => ({ ...st, template: text }));
    if (!saved) return;
    toast.success("Mensagem salva");
  }

  return (
    <div className="space-y-5">
      <PageTitle>Lembrete</PageTitle>
      <EnvioAutomatico />
      <h2 className="pt-2 font-display text-xl font-semibold">Mensagem do botão manual</h2>
      <p className="text-sm text-muted-foreground">
        Esse texto é usado no botão “Lembrete” de cada atendimento, que abre o WhatsApp para você enviar. Toque nos campos para inseri-los.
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
    </div>
  );
}

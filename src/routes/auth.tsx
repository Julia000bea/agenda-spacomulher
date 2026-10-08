import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Btn, ErrorMsg, Field } from "@/components/app/ui";
import logoAsset from "@/assets/logo.png.asset.json";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
      { title: "Entrar — Spaço Mulher" },
      { name: "description", content: "Acesso restrito ao sistema de gestão da Spaço Mulher." },
      { property: "og:title", content: "Entrar — Spaço Mulher" },
      { property: "og:description", content: "Acesso restrito ao sistema de gestão da Spaço Mulher." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/", replace: true });
    });
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) return setError("Informe e-mail e senha.");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      return setError(
        error.message.toLowerCase().includes("email not confirmed")
          ? "Este e-mail ainda não foi confirmado."
          : "E-mail ou senha incorretos.",
      );
    }
    navigate({ to: "/", replace: true });
  }

  async function recover(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (!email.trim()) return setError("Informe o e-mail da conta.");
    setBusy(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setError(error.status === 429 ? "Aguarde alguns minutos antes de tentar novamente." : "Não foi possível solicitar o link. Tente novamente.");
      } else {
        setSent(true);
      }
    } catch {
      setError("Não foi possível solicitar o link. Verifique a conexão e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src={logoAsset.url} alt="Logo Spaço Mulher" className="h-20 w-20 rounded-full object-cover shadow-md" />
          <p className="mt-3 font-display text-lg font-semibold uppercase tracking-[0.14em] text-primary">
            Spaço<span className="font-light">Mulher</span>
          </p>
          <p className="mt-1 rounded-sm bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.22em] text-primary-foreground">
            Estética corporal e facial
          </p>
        </div>
        <form onSubmit={recovering ? recover : submit} className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm">
          <h1 className="text-2xl font-semibold">{recovering ? "Recuperar acesso" : "Entrar"}</h1>
          {sent ? <p role="status" className="text-sm text-muted-foreground">Se houver uma conta com esse e-mail, você receberá um link para definir uma nova senha. Confira também o spam.</p> : <>
          <Field label="E-mail">
            <input type="email" required autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          {!recovering && <Field label="Senha">
            <input type="password" autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>}
          <ErrorMsg>{error}</ErrorMsg>
          <Btn type="submit" disabled={busy} className="w-full py-3">{recovering ? (busy ? "Solicitando…" : "Enviar link por e-mail") : (busy ? "Entrando…" : "Entrar")}</Btn>
          </>}
          <Btn type="button" variant="ghost" disabled={busy} className="w-full" onClick={() => { setRecovering(!recovering); setSent(false); setError(""); setPassword(""); }}>
            {recovering ? "Voltar para entrar" : "Esqueci minha senha"}
          </Btn>
        </form>
      </div>
    </div>
  );
}

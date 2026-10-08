import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Btn, ErrorMsg, Field } from "@/components/app/ui";
import logoAsset from "@/assets/logo.png.asset.json";
import { hasRecoveryIntent } from "@/lib/password-recovery";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [
    { title: "Nova senha — Spaço Mulher" },
    { name: "description", content: "Recupere seu acesso à Spaço Mulher com uma nova senha." },
    { property: "og:title", content: "Nova senha — Spaço Mulher" },
    { property: "og:description", content: "Recupere seu acesso à Spaço Mulher com uma nova senha." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: ResetPasswordPage,
});

export function ResetPasswordPage() {
  const [state, setState] = useState<"checking" | "ready" | "invalid" | "done">("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let recovered = false;
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const { data } = supabase.auth.onAuthStateChange(event => {
      if (event === "PASSWORD_RECOVERY") {
        recovered = true;
        if (active) setState("ready");
      }
    });
    async function check() {
      try {
        const token = query.get("token_hash");
        if (token && query.get("type") === "recovery") {
          const result = await supabase.auth.verifyOtp({ token_hash: token, type: "recovery" });
          if (active) setState(result.error ? "invalid" : "ready");
        } else {
          const result = await supabase.auth.getUser();
          if (active) setState(!result.error && result.data.user && (recovered || hasRecoveryIntent() || hash.get("type") === "recovery") ? "ready" : "invalid");
        }
      } catch {
        if (active) setState("invalid");
      } finally {
        if (active) window.history.replaceState(null, "", window.location.pathname);
      }
    }
    void check();
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || state !== "ready") return;
    setError("");
    if (password !== confirmation) return setError("As senhas não coincidem.");
    setBusy(true);
    try {
      const result = await supabase.auth.updateUser({ password });
      if (result.error) {
        setError(result.error.code === "weak_password" ? "Escolha uma senha mais forte, que não tenha sido exposta em vazamentos." : "Não foi possível alterar a senha. Tente outra senha ou solicite um novo link.");
        return;
      }
      setPassword("");
      setConfirmation("");
      await supabase.auth.signOut({ scope: "local" });
      setState("done");
    } catch {
      setError("Não foi possível concluir. Verifique a conexão e tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src={logoAsset.url} alt="Logo Spaço Mulher" className="h-20 w-20 rounded-full object-cover shadow-md" />
          <p className="mt-3 font-display text-lg font-semibold uppercase text-primary">Spaço Mulher</p>
        </div>
        <div className="space-y-4 rounded-2xl border bg-card p-5 shadow-sm">
          <h1 className="text-2xl font-semibold">{state === "done" ? "Senha alterada" : "Nova senha"}</h1>
          {state === "checking" && <p role="status" className="text-sm text-muted-foreground">Verificando o link…</p>}
          {state === "invalid" && <ErrorMsg>Este link é inválido ou expirou. Solicite um novo link na página de entrada.</ErrorMsg>}
          {state === "done" && <p role="status" className="text-sm text-muted-foreground">Sua senha foi alterada. Entre com a nova senha.</p>}
          {state === "ready" && <form onSubmit={submit} className="space-y-4">
            <Field label="Nova senha"><input type="password" autoComplete="new-password" required minLength={6} className="field" value={password} onChange={e => setPassword(e.target.value)} /></Field>
            <Field label="Confirmar nova senha"><input type="password" autoComplete="new-password" required minLength={6} className="field" value={confirmation} onChange={e => setConfirmation(e.target.value)} /></Field>
            <ErrorMsg>{error}</ErrorMsg>
            <Btn type="submit" disabled={busy} className="w-full py-3">{busy ? "Salvando…" : "Salvar nova senha"}</Btn>
          </form>}
          {state !== "checking" && <Link to="/auth" className="block text-center text-sm font-semibold text-primary">Voltar para entrar</Link>}
        </div>
      </div>
    </div>
  );
}
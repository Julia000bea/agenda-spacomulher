import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { CalendarHeart, Users, Sparkles, MessageCircleHeart, ChartNoAxesCombined, Moon, Sun, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clearData, loadData, refreshData, setState, useStore } from "@/lib/store";
import { LOGO_URL } from "@/lib/brand";

/** Minutes without any touch/click/typing before the session is closed. */
const IDLE_MINUTES = 30;

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AppShell,
});

const nav = [
  { to: "/", label: "Agenda", icon: CalendarHeart },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/servicos", label: "Serviços", icon: Sparkles },
  { to: "/lembrete", label: "Lembrete", icon: MessageCircleHeart },
  { to: "/resumo", label: "Resumo", icon: ChartNoAxesCombined },
] as const;

function AppShell() {
  const s = useStore();
  const navigate = useNavigate();
  const { queryClient } = Route.useRouteContext();

  async function signOut(msg?: string) {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearData();
    await supabase.auth.signOut();
    if (msg) toast.info(msg);
    navigate({ to: "/auth", replace: true });
  }

  useEffect(() => {
    void loadData();
    // Ao voltar para o app (ex.: celular), busca novidades como lembretes enviados automaticamente.
    const onVisible = () => { if (document.visibilityState === "visible") refreshData(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let lastActivity = Date.now();
    const check = () => {
      if (Date.now() - lastActivity >= IDLE_MINUTES * 60_000) void signOut("Sessão encerrada por falta de uso. Entre de novo.");
    };
    const reset = () => {
      if (Date.now() - lastActivity >= IDLE_MINUTES * 60_000) { check(); return; }
      lastActivity = Date.now();
      clearTimeout(t);
      t = setTimeout(() => void signOut("Sessão encerrada por falta de uso. Entre de novo."), IDLE_MINUTES * 60_000);
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(t);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen pb-24 md:pb-8">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link to="/" className="flex items-center gap-2 leading-none">
            <img src={LOGO_URL} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover sm:h-9 sm:w-9" />
            <span>
              <span className="block font-display text-lg font-semibold uppercase tracking-[0.1em] text-primary sm:text-xl sm:tracking-[0.12em]">
                Spaço<span className="font-light">Mulher</span>
              </span>
              <span className="mt-1 block w-fit rounded-sm bg-primary px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-[0.16em] text-primary-foreground sm:text-[9px] sm:tracking-[0.22em]">
                Estética corporal e facial
              </span>
            </span>
          </Link>
          <nav className="hidden gap-1 md:flex">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                activeOptions={{ exact: n.to === "/" }}
                className="rounded-full px-2 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted"
                activeProps={{ className: "bg-secondary text-secondary-foreground" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center">
            <button
              aria-label="Alternar modo claro/escuro"
              onClick={() => setState((st) => ({ ...st, theme: st.theme === "dark" ? "light" : "dark" }))}
              className="rounded-full p-2 text-muted-foreground hover:bg-muted"
            >
              {s.theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <button aria-label="Sair" title="Sair" onClick={() => void signOut()} className="rounded-full p-2 text-muted-foreground hover:bg-muted">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-5">
        {s.loaded ? <Outlet /> : <p className="py-16 text-center text-muted-foreground">Carregando…</p>}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold text-muted-foreground"
              activeProps={{ className: "text-primary" }}
            >
              <n.icon className="h-5 w-5" />
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}

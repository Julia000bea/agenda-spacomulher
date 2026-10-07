import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { CalendarHeart, Users, Sparkles, MessageCircleHeart, Moon, Sun } from "lucide-react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { setState, useStore } from "../lib/store";
import logoAsset from "@/assets/logo.png.asset.json";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página não encontrada</h2>
        <div className="mt-6">
          <Link to="/" className="inline-flex rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Voltar para a agenda
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold text-foreground">Algo deu errado</h1>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-6 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Tentar de novo
        </button>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Spaço Mulher — Gestão da clínica" },
      { name: "description", content: "Agenda, clientes, serviços e lembretes por WhatsApp para sua clínica de estética." },
      { property: "og:title", content: "Spaço Mulher — Gestão da clínica" },
      { property: "og:description", content: "Agenda, clientes, serviços e lembretes por WhatsApp." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Nunito+Sans:wght@400;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const nav = [
  { to: "/", label: "Agenda", icon: CalendarHeart },
  { to: "/clientes", label: "Clientes", icon: Users },
  { to: "/servicos", label: "Serviços", icon: Sparkles },
  { to: "/lembrete", label: "Lembrete", icon: MessageCircleHeart },
] as const;

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const s = useStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", s.theme === "dark");
  }, [s.theme]);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen pb-24 md:pb-8">
        <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <Link to="/" className="flex items-center gap-2 leading-none">
              <img src={logoAsset.url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover sm:h-9 sm:w-9" />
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
                  className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-muted"
                  activeProps={{ className: "bg-secondary text-secondary-foreground" }}
                >
                  {n.label}
                </Link>
              ))}
            </nav>
            <button
              aria-label="Alternar modo claro/escuro"
              onClick={() => setState((st) => ({ ...st, theme: st.theme === "dark" ? "light" : "dark" }))}
              className="rounded-full p-2 text-muted-foreground hover:bg-muted"
            >
              {s.theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-5">{mounted ? <Outlet /> : null}</main>
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
          <div className="grid grid-cols-4">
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
      <Toaster position="top-center" richColors theme={s.theme} />
    </QueryClientProvider>
  );
}

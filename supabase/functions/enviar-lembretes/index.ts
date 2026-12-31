// Supabase Edge Function: envia os lembretes de atendimento pelo WhatsApp (YCloud).
//
// Chamadas aceitas:
//  - Agendador (pg_cron, de hora em hora), cabeçalho x-cron-secret: envia os lembretes de amanhã
//    para cada usuária que ligou o envio automático, a partir da hora escolhida e até as 20h.
//    Com {"dry": true} só lista o que seria enviado, sem enviar nada.
//  - App (usuária logada): {"acao":"status"} diz se a YCloud está configurada;
//    {"acao":"teste","telefone":"..."} manda um lembrete de exemplo para esse número.
//
// Segredos (Supabase → Edge Functions → Secrets): YCLOUD_API_KEY e YCLOUD_FROM.
// A senha do agendador fica no Vault do banco (lembretes_cron_secret) e é conferida por RPC.
import {
  MAX_TENTATIVAS, agoraBrasilia, corpoYCloud, erroAmigavel, horaDeEnviar, paraE164, parametros, somarDias,
} from "./logic.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
  (() => { try { return Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"))[0] as string; } catch { return ""; } })();
const YCLOUD_API_KEY = Deno.env.get("YCLOUD_API_KEY") ?? "";
const YCLOUD_FROM = Deno.env.get("YCLOUD_FROM") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const configurado = () => Boolean(YCLOUD_API_KEY && paraE164(YCLOUD_FROM));

/** Acesso ao banco com a chave de serviço (ignora RLS; usado só aqui no servidor). */
async function db(path: string, init: RequestInit = {}) {
  const headers: Record<string, string> = {
    apikey: SERVICE_KEY,
    "Content-Type": "application/json",
    Prefer: "return=representation",
    ...(init.headers as Record<string, string> ?? {}),
  };
  if (SERVICE_KEY.startsWith("eyJ")) headers.Authorization = `Bearer ${SERVICE_KEY}`;
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
  const text = await r.text();
  if (!r.ok) throw new Error(`db ${r.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

async function enviar(to: string, params: string[]): Promise<{ ok: true } | { ok: false; status: number; erro: string; config: boolean }> {
  const r = await fetch("https://api.ycloud.com/v2/whatsapp/messages/sendDirectly", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-API-Key": YCLOUD_API_KEY },
    body: JSON.stringify(corpoYCloud(paraE164(YCLOUD_FROM)!, to, params)),
  });
  const text = await r.text();
  let failed = !r.ok;
  try { if (JSON.parse(text)?.status === "failed") failed = true; } catch { /* resposta sem JSON */ }
  if (!failed) return { ok: true };
  const erro = erroAmigavel(r.status, text);
  const config = r.status === 401 || r.status === 403 || /YCloud|Modelo/.test(erro);
  console.error("ycloud", r.status, text.slice(0, 500));
  return { ok: false, status: r.status, erro, config };
}

type Linha = {
  id: string; data: string; horario: string; lembrete_tentativas: number;
  cliente: { nome: string; whatsapp: string } | null; servico: { nome: string } | null;
};

async function rodarAgendador(dry: boolean) {
  if (!configurado() && !dry) return { configurado: false, enviados: 0 };
  const { data: hoje, hora } = agoraBrasilia();
  const amanha = somarDias(hoje, 1);
  const cfgs: { user_id: string; lembrete_hora: number }[] =
    await db("configuracoes?select=user_id,lembrete_hora&lembrete_auto=is.true");
  const resumo = { configurado: configurado(), hoje, hora, amanha, enviados: 0, falhas: 0, previstos: [] as unknown[], parou: "" };

  for (const cfg of cfgs) {
    if (!horaDeEnviar(hora, cfg.lembrete_hora)) continue;
    const linhas: Linha[] = await db(
      `atendimentos?select=id,data,horario,lembrete_tentativas,cliente:clientes(nome,whatsapp),servico:servicos(nome)` +
      `&user_id=eq.${cfg.user_id}&data=eq.${amanha}&situacao=eq.agendado&lembrete_enviado_em=is.null` +
      `&lembrete_tentativas=lt.${MAX_TENTATIVAS}&order=horario`,
    );
    for (const l of linhas) {
      if (!l.cliente || !l.servico) continue;
      const to = paraE164(l.cliente.whatsapp);
      const params = parametros({ nome: l.cliente.nome, servico: l.servico.nome, data: l.data, horario: l.horario });
      if (dry) { resumo.previstos.push({ id: l.id, to: to ? `${to.slice(0, 6)}…${to.slice(-2)}` : null, params }); continue; }
      if (!to) {
        await db(`atendimentos?id=eq.${l.id}`, { method: "PATCH", body: JSON.stringify({ lembrete_erro: "Telefone inválido", lembrete_tentativas: MAX_TENTATIVAS }) });
        resumo.falhas++;
        continue;
      }
      // "Reserva" o atendimento antes de enviar: se duas execuções coincidirem, só uma envia.
      const reservado = await db(
        `atendimentos?id=eq.${l.id}&lembrete_enviado_em=is.null&lembrete_tentativas=eq.${l.lembrete_tentativas}`,
        { method: "PATCH", body: JSON.stringify({ lembrete_tentativas: l.lembrete_tentativas + 1 }) },
      );
      if (!reservado?.length) continue;
      const r = await enviar(to, params);
      if (r.ok) {
        await db(`atendimentos?id=eq.${l.id}`, {
          method: "PATCH",
          body: JSON.stringify({ lembrete_enviado_em: new Date().toISOString(), lembrete_via: "automatico", lembrete_erro: null }),
        });
        resumo.enviados++;
      } else {
        // Problema de configuração (chave, modelo, saldo): não gasta a tentativa e para por aqui.
        await db(`atendimentos?id=eq.${l.id}`, {
          method: "PATCH",
          body: JSON.stringify({ lembrete_erro: r.erro, ...(r.config ? { lembrete_tentativas: l.lembrete_tentativas } : {}) }),
        });
        resumo.falhas++;
        if (r.config) { resumo.parou = r.erro; return resumo; }
      }
    }
  }
  return resumo;
}

async function usuarioLogado(req: Request): Promise<string | null> {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { Authorization: auth, apikey: ANON_KEY || SERVICE_KEY } });
  if (!r.ok) return null;
  return (await r.json())?.id ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "Método não permitido" }, 405);
  const body = await req.json().catch(() => ({}));

  try {
    const segredo = req.headers.get("x-cron-secret");
    if (segredo) {
      const ok = await db("rpc/verificar_segredo_cron", { method: "POST", body: JSON.stringify({ s: segredo }) });
      if (ok !== true) return json({ erro: "Não autorizado" }, 401);
      return json(await rodarAgendador(body?.dry === true));
    }

    const userId = await usuarioLogado(req);
    if (!userId) return json({ erro: "Não autorizado" }, 401);

    if (body?.acao === "status") return json({ configurado: configurado() });

    if (body?.acao === "teste") {
      if (!configurado()) return json({ ok: false, erro: "A YCloud ainda não foi configurada" });
      const to = paraE164(String(body.telefone ?? ""));
      if (!to) return json({ ok: false, erro: "Telefone inválido" });
      const amanha = somarDias(agoraBrasilia().data, 1);
      const r = await enviar(to, parametros({ nome: "Teste", servico: "Limpeza de pele", data: amanha, horario: "14:00" }));
      return json(r.ok ? { ok: true } : { ok: false, erro: r.erro });
    }

    return json({ erro: "Ação desconhecida" }, 400);
  } catch (e) {
    console.error(e);
    return json({ erro: "Erro interno" }, 500);
  }
});

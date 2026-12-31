// Regras puras do envio automático de lembretes (sem rede), testadas em src/test/lembretes-auto.test.ts.

export const TEMPLATE_NAME = "lembrete_atendimento";
export const TEMPLATE_LANG = "pt_BR";
/** Envios automáticos só acontecem dentro deste horário (Brasília), nunca de madrugada. */
export const ULTIMA_HORA = 20;
export const MAX_TENTATIVAS = 3;

const DIAS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** Data (AAAA-MM-DD) e hora (0–23) atuais em Brasília. */
export function agoraBrasilia(now: Date = new Date()): { data: string; hora: number } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
    }).formatToParts(now).map((x) => [x.type, x.value]),
  );
  return { data: `${p["year"]}-${p["month"]}-${p["day"]}`, hora: Number(p["hour"]) % 24 };
}

export function somarDias(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + n));
  return dt.toISOString().slice(0, 10);
}

/** Deve enviar agora? Depois da hora escolhida e até as 20h. */
export function horaDeEnviar(horaAtual: number, horaEscolhida: number): boolean {
  return horaAtual >= horaEscolhida && horaAtual <= ULTIMA_HORA;
}

/** "07/01 (quarta-feira)" */
export function rotuloDia(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dia = DIAS[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()];
  return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")} (${dia})`;
}

/** Telefone salvo como "(49) 99999-9999" -> "+5549999999999". Null se não parecer um celular/fixo BR. */
export function paraE164(telefone: string): string | null {
  let digits = telefone.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) digits = "55" + digits;
  if (!/^55\d{10,11}$/.test(digits)) return null;
  return "+" + digits;
}

/** Os 4 valores do modelo: nome, serviço, dia, hora. */
export function parametros(a: { nome: string; servico: string; data: string; horario: string }): string[] {
  const primeiroNome = a.nome.trim().split(/\s+/)[0] || a.nome.trim();
  return [primeiroNome, a.servico.trim(), rotuloDia(a.data), a.horario.slice(0, 5)];
}

export function corpoYCloud(from: string, to: string, params: string[]) {
  return {
    from,
    to,
    type: "template",
    template: {
      name: TEMPLATE_NAME,
      language: { code: TEMPLATE_LANG },
      components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
    },
  };
}

/** Mensagem curta em português para mostrar na agenda quando falhar. */
export function erroAmigavel(status: number, texto: string): string {
  const t = texto.toLowerCase();
  if (status === 401 || status === 403) return "Chave da YCloud inválida";
  if (t.includes("template")) return "Modelo do lembrete ainda não aprovado";
  if (t.includes("balance") || t.includes("insufficient") || t.includes("payment")) return "Sem saldo na YCloud";
  if (t.includes("not a valid whatsapp") || t.includes("recipient") || t.includes("invalid phone") || t.includes("phone number")) return "Número sem WhatsApp ou inválido";
  return `Falha no envio (${status})`;
}

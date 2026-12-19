import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Input = {
  date: string;
  serviceName: string;
  duration: number;
  busy: { start: string; end: string }[];
  free: string[];
};
export type Suggestion = { time: string; reason: string };

/** Asks the AI to pick the best free start times. Only times are sent — never client names or health notes. */
export const suggestTimes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Input) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || !Array.isArray(d.free) || d.free.length > 200) throw new Error("Dados inválidos");
    return d;
  })
  .handler(async ({ data }): Promise<{ suggestions: Suggestion[] } | { error: string }> => {
    if (data.free.length === 0) return { suggestions: [] };
    // Opcional: sem OPENAI_API_KEY a agenda funciona normalmente, só sem as sugestões.
    const apiKey = process.env["OPENAI_API_KEY"];
    if (!apiKey) return { error: "Sugestões automáticas não estão ativadas." };
    const model = process.env["OPENAI_MODEL"] || "gpt-5-mini";
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText } = await import("ai");
    const provider = createOpenAI({ apiKey });
    try {
      const result = streamText({
        model: provider.responses(model),
        maxRetries: 0,
        instructions:
          "Você ajuda uma esteticista que trabalha sozinha a escolher horários. Escolha até 3 horários da lista de horários livres (use exatamente os valores da lista). Prefira horários colados a atendimentos existentes (sem buracos ociosos), evite fragmentar o dia e, se o dia estiver vazio, prefira manhã. Responda SOMENTE com JSON: {\"suggestions\":[{\"time\":\"HH:MM\",\"reason\":\"frase curta em português\"}]}",
        messages: [{ role: "user", content: JSON.stringify(data) }],
        providerOptions: { openai: { store: false, reasoningEffort: "low" } },
      });
      const text = await result.text;
      const match = text.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(match?.[0] ?? "{}") as { suggestions?: Suggestion[] };
      const allowed = new Set(data.free);
      const suggestions = (parsed.suggestions ?? [])
        .filter((s) => typeof s.time === "string" && allowed.has(s.time))
        .slice(0, 3)
        .map((s) => ({ time: s.time, reason: String(s.reason ?? "").slice(0, 200) }));
      if (!suggestions.length) return { error: "A sugestão não veio como esperado. Tente de novo." };
      return { suggestions };
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      console.error("suggestTimes", status, e);
      if (status === 429) return { error: "Muitas solicitações agora. Aguarde um pouco e tente de novo." };
      if (status === 402) return { error: "Os créditos da OpenAI acabaram. Adicione créditos na conta da OpenAI para continuar usando as sugestões." };
      return { error: "Não foi possível gerar sugestões agora. Tente de novo." };
    }
  });

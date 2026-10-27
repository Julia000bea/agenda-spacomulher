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
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { error: "Serviço de sugestões não configurado." };
    const { createOpenAI } = await import("@ai-sdk/openai");
    const { streamText } = await import("ai");
    const provider = createOpenAI({
      baseURL: "https://ai.gateway.lovable.dev/v1",
      apiKey,
      headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    });
    try {
      const result = streamText({
        model: provider.responses("openai/gpt-6-astra"),
        maxRetries: 0,
        instructions:
          "Você ajuda uma esteticista que trabalha sozinha a escolher horários. Escolha até 3 horários da lista de horários livres (use exatamente os valores da lista). Prefira horários colados a atendimentos existentes (sem buracos ociosos), evite fragmentar o dia e, se o dia estiver vazio, prefira manhã. Responda SOMENTE com JSON: {\"suggestions\":[{\"time\":\"HH:MM\",\"reason\":\"frase curta em português\"}]}",
        messages: [{ role: "user", content: JSON.stringify(data) }],
        providerOptions: { openai: { store: false, forceReasoning: true, reasoningEffort: "low" } },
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
      if (status === 402) return { error: "Os créditos de IA acabaram. Adicione créditos para continuar usando as sugestões." };
      return { error: "Não foi possível gerar sugestões agora. Tente de novo." };
    }
  });

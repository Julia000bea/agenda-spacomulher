import { describe, expect, it } from "vitest";
import {
  agoraBrasilia, corpoYCloud, erroAmigavel, horaDeEnviar, paraE164, parametros, rotuloDia, somarDias,
} from "../../supabase/functions/enviar-lembretes/logic";

describe("lembretes automáticos — regras", () => {
  it("usa o horário de Brasília, inclusive perto da meia-noite UTC", () => {
    // 02:30 UTC de 31/12 = 23:30 de 30/12 em Brasília (UTC-3)
    expect(agoraBrasilia(new Date("2026-12-31T02:30:00Z"))).toEqual({ data: "2026-12-30", hora: 23 });
    expect(agoraBrasilia(new Date("2026-12-30T12:05:00Z"))).toEqual({ data: "2026-12-30", hora: 9 });
  });

  it("soma dias atravessando mês e ano", () => {
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(somarDias("2027-02-28", 1)).toBe("2027-03-01");
  });

  it("só envia depois da hora escolhida e nunca depois das 20h", () => {
    expect(horaDeEnviar(8, 9)).toBe(false);
    expect(horaDeEnviar(9, 9)).toBe(true);
    expect(horaDeEnviar(15, 9)).toBe(true); // atendimento marcado mais tarde no dia ainda recebe
    expect(horaDeEnviar(21, 9)).toBe(false);
  });

  it("monta o dia em português", () => {
    expect(rotuloDia("2027-01-07")).toBe("07/01 (quinta-feira)");
    expect(rotuloDia("2027-01-03")).toBe("03/01 (domingo)");
  });

  it("converte os telefones salvos no app para o formato internacional", () => {
    expect(paraE164("(49) 99999-1234")).toBe("+5549999991234");
    expect(paraE164("4933221100")).toBe("+554933221100");
    expect(paraE164("+55 49 99999-1234")).toBe("+5549999991234");
    expect(paraE164("123")).toBeNull();
    expect(paraE164("")).toBeNull();
  });

  it("preenche o modelo com primeiro nome, serviço, dia e hora", () => {
    expect(parametros({ nome: "  Ana Júlia Souza ", servico: "Limpeza de pele ", data: "2027-01-07", horario: "14:00:00" }))
      .toEqual(["Ana", "Limpeza de pele", "07/01 (quinta-feira)", "14:00"]);
  });

  it("monta o pedido no formato da YCloud", () => {
    const b = corpoYCloud("+5549000000000", "+5549111111111", ["Ana", "X", "Y", "Z"]);
    expect(b.template.name).toBe("lembrete_atendimento");
    expect(b.template.language.code).toBe("pt_BR");
    expect(b.template.components[0]!.parameters).toHaveLength(4);
  });

  it("traduz os erros mais comuns", () => {
    expect(erroAmigavel(401, "")).toBe("Chave da YCloud inválida");
    expect(erroAmigavel(400, "Template lembrete_atendimento does not exist")).toBe("Modelo do lembrete ainda não aprovado");
    expect(erroAmigavel(400, "Insufficient balance")).toBe("Sem saldo na YCloud");
    expect(erroAmigavel(400, "Recipient phone number not a valid WhatsApp user")).toBe("Número sem WhatsApp ou inválido");
    expect(erroAmigavel(500, "boom")).toBe("Falha no envio (500)");
  });
});

import { appointmentRows } from "@/lib/store";

describe("gravação dos atendimentos — não apaga lembrete automático", () => {
  const base = { id: "a1", clientId: "c", serviceId: "s", date: "2027-01-07", time: "09:00", status: "agendado" as const };

  it("editar só o status não envia os campos do lembrete (preserva envio automático feito no servidor)", () => {
    const prev = [{ ...base, lembrete_enviado_em: null }];
    const next = [{ ...base, status: "concluido" as const, lembrete_enviado_em: null }];
    const r = appointmentRows(prev, next);
    expect(r.withReminder).toHaveLength(0);
    expect(r.plain).toHaveLength(1);
    expect(r.plain[0]).not.toHaveProperty("lembrete_enviado_em");
  });

  it("marcar como enviado à mão grava via manual e limpa o erro", () => {
    const prev = [{ ...base, lembrete_enviado_em: null, lembrete_erro: "Sem saldo na YCloud" }];
    const next = [{ ...base, lembrete_enviado_em: "2027-01-06T12:00:00Z", lembrete_via: "manual" as const, lembrete_erro: null }];
    const r = appointmentRows(prev, next);
    expect(r.withReminder[0]).toMatchObject({ lembrete_enviado_em: "2027-01-06T12:00:00Z", lembrete_via: "manual", lembrete_erro: null });
  });

  it("desfazer apaga a marca e o 'via'", () => {
    const prev = [{ ...base, lembrete_enviado_em: "2027-01-06T12:00:00Z", lembrete_via: "automatico" as const }];
    const next = [{ ...base, lembrete_enviado_em: null, lembrete_via: null }];
    expect(appointmentRows(prev, next).withReminder[0]).toMatchObject({ lembrete_enviado_em: null, lembrete_via: null });
  });

  it("atendimento novo vai completo", () => {
    expect(appointmentRows([], [{ ...base }]).withReminder).toHaveLength(1);
  });
});

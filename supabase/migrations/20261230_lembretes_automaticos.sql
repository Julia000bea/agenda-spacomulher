-- Lembretes automáticos pelo WhatsApp (YCloud). Só acrescenta colunas; não altera dados.

-- Configuração por usuária: ligado/desligado e hora do envio (horário de Brasília).
ALTER TABLE public.configuracoes
  ADD COLUMN IF NOT EXISTS lembrete_auto boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS lembrete_hora smallint NOT NULL DEFAULT 9;
DO $$ BEGIN
  ALTER TABLE public.configuracoes ADD CONSTRAINT configuracoes_lembrete_hora_check CHECK (lembrete_hora BETWEEN 6 AND 20);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Por atendimento: como o lembrete foi enviado, último erro e tentativas automáticas.
ALTER TABLE public.atendimentos
  ADD COLUMN IF NOT EXISTS lembrete_via text,
  ADD COLUMN IF NOT EXISTS lembrete_erro text,
  ADD COLUMN IF NOT EXISTS lembrete_tentativas smallint NOT NULL DEFAULT 0;
DO $$ BEGIN
  ALTER TABLE public.atendimentos ADD CONSTRAINT atendimentos_lembrete_via_check CHECK (lembrete_via IN ('manual','automatico'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Remarcou (data, horário, serviço ou cliente)? O lembrete volta a ficar pendente.
CREATE OR REPLACE FUNCTION public.atendimentos_sem_sobreposicao()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE dur int;
BEGIN
  SELECT duracao_min INTO dur FROM public.servicos WHERE id = NEW.servico_id AND user_id = NEW.user_id;
  IF dur IS NULL THEN RAISE EXCEPTION 'Serviço inválido'; END IF;
  NEW.periodo := tsrange(NEW.data + NEW.horario, NEW.data + NEW.horario + make_interval(mins => dur), '[)');
  IF TG_OP = 'UPDATE' THEN
    IF NEW.data IS DISTINCT FROM OLD.data OR NEW.horario IS DISTINCT FROM OLD.horario
       OR NEW.servico_id IS DISTINCT FROM OLD.servico_id OR NEW.cliente_id IS DISTINCT FROM OLD.cliente_id THEN
      NEW.lembrete_enviado_em := NULL;
      NEW.lembrete_via := NULL;
      NEW.lembrete_erro := NULL;
      NEW.lembrete_tentativas := 0;
    END IF;
  END IF;
  IF NEW.lembrete_enviado_em IS NULL THEN NEW.lembrete_via := NULL; END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.atendimentos_sem_sobreposicao() FROM PUBLIC, anon, authenticated;

-- Busca rápida dos lembretes pendentes de um dia.
CREATE INDEX IF NOT EXISTS atendimentos_lembrete_pendente_idx
  ON public.atendimentos (data) WHERE situacao = 'agendado' AND lembrete_enviado_em IS NULL;

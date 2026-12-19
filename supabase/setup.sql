-- =====================================================================
-- Agenda Spaço Mulher — criação completa do banco no Supabase
-- Como usar: Supabase → SQL Editor → New query → cole tudo → Run.
-- Rode uma única vez num projeto novo (vazio).
-- =====================================================================

-- Extensão usada para impedir horários sobrepostos (constraint EXCLUDE).
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;

-- ---------------------------------------------------------------------
-- CLIENTES
-- ---------------------------------------------------------------------
CREATE TABLE public.clientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  nome text NOT NULL CHECK (length(trim(nome)) >= 2),
  whatsapp text NOT NULL,
  data_nascimento date,
  observacoes text NOT NULL DEFAULT '',
  consentimento_lgpd boolean NOT NULL DEFAULT false CHECK (consentimento_lgpd),
  consentimento_em timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX clientes_user_idx ON public.clientes (user_id);

-- ---------------------------------------------------------------------
-- SERVIÇOS
-- ---------------------------------------------------------------------
CREATE TABLE public.servicos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  nome text NOT NULL CHECK (length(trim(nome)) >= 1),
  duracao_min integer NOT NULL CHECK (duracao_min BETWEEN 5 AND 600),
  preco numeric(10,2) NOT NULL CHECK (preco >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX servicos_user_idx ON public.servicos (user_id);

-- ---------------------------------------------------------------------
-- ATENDIMENTOS
-- ---------------------------------------------------------------------
CREATE TABLE public.atendimentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  cliente_id uuid NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  servico_id uuid NOT NULL REFERENCES public.servicos(id) ON DELETE RESTRICT,
  data date NOT NULL,
  horario time NOT NULL,
  situacao text NOT NULL DEFAULT 'agendado' CHECK (situacao IN ('agendado','concluido','cancelado')),
  lembrete_enviado_em timestamptz,
  periodo tsrange,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Dois atendimentos não cancelados da mesma pessoa não podem se sobrepor.
  CONSTRAINT atendimentos_no_overlap EXCLUDE USING gist (user_id WITH =, periodo WITH &&) WHERE (situacao <> 'cancelado')
);
CREATE INDEX atendimentos_user_data_idx ON public.atendimentos (user_id, data);
CREATE INDEX atendimentos_cliente_idx ON public.atendimentos (cliente_id);
CREATE INDEX atendimentos_servico_idx ON public.atendimentos (servico_id);

-- ---------------------------------------------------------------------
-- CONFIGURAÇÕES (uma linha por usuária)
-- ---------------------------------------------------------------------
CREATE TABLE public.configuracoes (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  mensagem_lembrete text NOT NULL CHECK (length(trim(mensagem_lembrete)) > 0),
  tema text NOT NULL DEFAULT 'light' CHECK (tema IN ('light','dark')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- PERMISSÕES + RLS (cada usuária só vê os próprios dados)
-- ---------------------------------------------------------------------
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clientes, public.servicos, public.atendimentos, public.configuracoes TO authenticated;
GRANT ALL ON public.clientes, public.servicos, public.atendimentos, public.configuracoes TO service_role;
REVOKE ALL ON public.clientes, public.servicos, public.atendimentos, public.configuracoes FROM anon;

ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.servicos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atendimentos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "clientes_select_own" ON public.clientes FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "clientes_insert_own" ON public.clientes FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "clientes_update_own" ON public.clientes FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "clientes_delete_own" ON public.clientes FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE POLICY "servicos_select_own" ON public.servicos FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "servicos_insert_own" ON public.servicos FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "servicos_update_own" ON public.servicos FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "servicos_delete_own" ON public.servicos FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE POLICY "atendimentos_select_own" ON public.atendimentos FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "atendimentos_insert_own" ON public.atendimentos FOR INSERT TO authenticated WITH CHECK (
  user_id = (select auth.uid())
  AND EXISTS (SELECT 1 FROM public.clientes c WHERE c.id = cliente_id AND c.user_id = (select auth.uid()))
  AND EXISTS (SELECT 1 FROM public.servicos s WHERE s.id = servico_id AND s.user_id = (select auth.uid()))
);
CREATE POLICY "atendimentos_update_own" ON public.atendimentos FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (
  user_id = (select auth.uid())
  AND EXISTS (SELECT 1 FROM public.clientes c WHERE c.id = cliente_id AND c.user_id = (select auth.uid()))
  AND EXISTS (SELECT 1 FROM public.servicos s WHERE s.id = servico_id AND s.user_id = (select auth.uid()))
);
CREATE POLICY "atendimentos_delete_own" ON public.atendimentos FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE POLICY "config_select_own" ON public.configuracoes FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "config_insert_own" ON public.configuracoes FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "config_update_own" ON public.configuracoes FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "config_delete_own" ON public.configuracoes FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- REGRAS AUTOMÁTICAS (triggers)
-- ---------------------------------------------------------------------

-- Calcula o período do atendimento pela duração do serviço e zera o
-- lembrete quando data/horário/serviço/cliente mudam.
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
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER atendimentos_sem_sobreposicao
BEFORE INSERT OR UPDATE ON public.atendimentos
FOR EACH ROW EXECUTE FUNCTION public.atendimentos_sem_sobreposicao();

-- Se a duração de um serviço muda, recalcula os períodos dos atendimentos.
CREATE OR REPLACE FUNCTION public.refresh_service_periods()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.duracao_min IS DISTINCT FROM OLD.duracao_min THEN
    UPDATE public.atendimentos
       SET periodo = tsrange(data + horario, data + horario + make_interval(mins => NEW.duracao_min), '[)')
     WHERE servico_id = NEW.id AND user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER service_periods
AFTER UPDATE OF duracao_min ON public.servicos
FOR EACH ROW EXECUTE FUNCTION public.refresh_service_periods();

-- Consentimento LGPD obrigatório; a data do consentimento não pode ser alterada.
CREATE OR REPLACE FUNCTION public.record_client_consent()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT NEW.consentimento_lgpd THEN RAISE EXCEPTION 'Consentimento obrigatório'; END IF;
  IF TG_OP = 'INSERT' THEN NEW.consentimento_em := now(); ELSE NEW.consentimento_em := OLD.consentimento_em; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER client_consent
BEFORE INSERT OR UPDATE ON public.clientes
FOR EACH ROW EXECUTE FUNCTION public.record_client_consent();

-- Funções de trigger não devem ser chamadas diretamente pela API.
REVOKE EXECUTE ON FUNCTION public.atendimentos_sem_sobreposicao(), public.refresh_service_periods(), public.record_client_consent() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------
-- PING (mantém o projeto grátis ativo; não lê nenhum dado)
-- Chamado 1x por dia pelo GitHub Actions (.github/workflows/manter-supabase-ativo.yml)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ping()
RETURNS integer LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT 1 $$;
REVOKE EXECUTE ON FUNCTION public.ping() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ping() TO anon, authenticated;

-- CLIENTES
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
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clientes TO authenticated;
GRANT ALL ON public.clientes TO service_role;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "clientes_select_own" ON public.clientes FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "clientes_insert_own" ON public.clientes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "clientes_update_own" ON public.clientes FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "clientes_delete_own" ON public.clientes FOR DELETE TO authenticated USING (user_id = auth.uid());

-- SERVICOS
CREATE TABLE public.servicos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  nome text NOT NULL CHECK (length(trim(nome)) >= 1),
  duracao_min integer NOT NULL CHECK (duracao_min BETWEEN 5 AND 600),
  preco numeric(10,2) NOT NULL CHECK (preco >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.servicos TO authenticated;
GRANT ALL ON public.servicos TO service_role;
ALTER TABLE public.servicos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "servicos_select_own" ON public.servicos FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "servicos_insert_own" ON public.servicos FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "servicos_update_own" ON public.servicos FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "servicos_delete_own" ON public.servicos FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ATENDIMENTOS
CREATE TABLE public.atendimentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  cliente_id uuid NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  servico_id uuid NOT NULL REFERENCES public.servicos(id) ON DELETE RESTRICT,
  data date NOT NULL,
  horario time NOT NULL,
  situacao text NOT NULL DEFAULT 'agendado' CHECK (situacao IN ('agendado','concluido','cancelado')),
  lembrete_enviado_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX atendimentos_user_data_idx ON public.atendimentos (user_id, data);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.atendimentos TO authenticated;
GRANT ALL ON public.atendimentos TO service_role;
ALTER TABLE public.atendimentos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "atendimentos_select_own" ON public.atendimentos FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "atendimentos_insert_own" ON public.atendimentos FOR INSERT TO authenticated WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (SELECT 1 FROM public.clientes c WHERE c.id = cliente_id AND c.user_id = auth.uid())
  AND EXISTS (SELECT 1 FROM public.servicos s WHERE s.id = servico_id AND s.user_id = auth.uid())
);
CREATE POLICY "atendimentos_update_own" ON public.atendimentos FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (SELECT 1 FROM public.clientes c WHERE c.id = cliente_id AND c.user_id = auth.uid())
  AND EXISTS (SELECT 1 FROM public.servicos s WHERE s.id = servico_id AND s.user_id = auth.uid())
);
CREATE POLICY "atendimentos_delete_own" ON public.atendimentos FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Overlap guard (same rule as the app, enforced in the database too)
CREATE OR REPLACE FUNCTION public.atendimentos_sem_sobreposicao()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  dur int;
  conflito uuid;
BEGIN
  IF NEW.situacao = 'cancelado' THEN RETURN NEW; END IF;
  SELECT duracao_min INTO dur FROM servicos WHERE id = NEW.servico_id;
  SELECT a.id INTO conflito
  FROM atendimentos a JOIN servicos s ON s.id = a.servico_id
  WHERE a.user_id = NEW.user_id AND a.data = NEW.data AND a.id <> NEW.id
    AND a.situacao <> 'cancelado'
    AND NEW.horario < a.horario + make_interval(mins => s.duracao_min)
    AND a.horario < NEW.horario + make_interval(mins => dur)
  LIMIT 1;
  IF conflito IS NOT NULL THEN
    RAISE EXCEPTION 'Horário em conflito com outro atendimento' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER atendimentos_sem_sobreposicao
BEFORE INSERT OR UPDATE ON public.atendimentos
FOR EACH ROW EXECUTE FUNCTION public.atendimentos_sem_sobreposicao();

-- CONFIGURACOES (one row per user)
CREATE TABLE public.configuracoes (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  mensagem_lembrete text NOT NULL CHECK (length(trim(mensagem_lembrete)) > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.configuracoes TO authenticated;
GRANT ALL ON public.configuracoes TO service_role;
ALTER TABLE public.configuracoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "config_select_own" ON public.configuracoes FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "config_insert_own" ON public.configuracoes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "config_update_own" ON public.configuracoes FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "config_delete_own" ON public.configuracoes FOR DELETE TO authenticated USING (user_id = auth.uid());
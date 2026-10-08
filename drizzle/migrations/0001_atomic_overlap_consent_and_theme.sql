CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE public.configuracoes ADD COLUMN IF NOT EXISTS tema text NOT NULL DEFAULT 'light' CHECK (tema IN ('light','dark'));
ALTER TABLE public.atendimentos ADD COLUMN IF NOT EXISTS periodo tsrange;
CREATE OR REPLACE FUNCTION public.atendimentos_sem_sobreposicao()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE dur int;
BEGIN
  SELECT duracao_min INTO dur FROM public.servicos WHERE id = NEW.servico_id AND user_id = NEW.user_id;
  IF dur IS NULL THEN RAISE EXCEPTION 'Serviço inválido'; END IF;
  NEW.periodo := tsrange(NEW.data + NEW.horario, NEW.data + NEW.horario + make_interval(mins => dur), '[)');
  IF TG_OP = 'UPDATE' THEN
    IF NEW.data IS DISTINCT FROM OLD.data OR NEW.horario IS DISTINCT FROM OLD.horario OR NEW.servico_id IS DISTINCT FROM OLD.servico_id OR NEW.cliente_id IS DISTINCT FROM OLD.cliente_id THEN
      NEW.lembrete_enviado_em := NULL;
    END IF;
  END IF;
  RETURN NEW;
END $$;
UPDATE public.atendimentos a SET periodo = tsrange(a.data + a.horario, a.data + a.horario + make_interval(mins => s.duracao_min), '[)') FROM public.servicos s WHERE a.servico_id = s.id;
ALTER TABLE public.atendimentos ADD CONSTRAINT atendimentos_no_overlap EXCLUDE USING gist (user_id WITH =, periodo WITH &&) WHERE (situacao <> 'cancelado');
CREATE OR REPLACE FUNCTION public.refresh_service_periods()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.duracao_min IS DISTINCT FROM OLD.duracao_min THEN
   UPDATE public.atendimentos SET periodo = tsrange(data + horario, data + horario + make_interval(mins => NEW.duracao_min), '[)') WHERE servico_id = NEW.id AND user_id = NEW.user_id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER service_periods AFTER UPDATE OF duracao_min ON public.servicos FOR EACH ROW EXECUTE FUNCTION public.refresh_service_periods();
CREATE OR REPLACE FUNCTION public.record_client_consent()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NOT NEW.consentimento_lgpd THEN RAISE EXCEPTION 'Consentimento obrigatório'; END IF;
 IF TG_OP = 'INSERT' THEN NEW.consentimento_em := now(); ELSE NEW.consentimento_em := OLD.consentimento_em; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER client_consent BEFORE INSERT OR UPDATE ON public.clientes FOR EACH ROW EXECUTE FUNCTION public.record_client_consent();
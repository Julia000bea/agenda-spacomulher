-- Aplicado em 19/12/2026 no projeto em produção (não destrutivo).
-- Regras de acesso avaliando auth.uid() uma vez por consulta, índices e ping() para o GitHub Actions.
-- (Já incluído em supabase/setup.sql para projetos novos.)
CREATE INDEX IF NOT EXISTS clientes_user_idx ON public.clientes (user_id);
CREATE INDEX IF NOT EXISTS servicos_user_idx ON public.servicos (user_id);
CREATE OR REPLACE FUNCTION public.ping()
RETURNS integer LANGUAGE sql STABLE SET search_path = '' AS $$ SELECT 1 $$;
REVOKE EXECUTE ON FUNCTION public.ping() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ping() TO anon, authenticated;

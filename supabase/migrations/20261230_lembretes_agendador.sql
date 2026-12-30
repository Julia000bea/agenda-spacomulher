-- Agendador dos lembretes automáticos (aplicado em 30/12/2026).
-- Requer a função "enviar-lembretes" (supabase/functions/enviar-lembretes) publicada.

-- Senha interna do agendador, gerada no próprio banco e guardada criptografada no Vault.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'lembretes_cron_secret') THEN
    PERFORM vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'lembretes_cron_secret', 'Senha do agendador de lembretes (pg_cron -> edge function)');
  END IF;
END $$;

-- A função de envio confere a senha por aqui; só a chave de serviço pode chamar.
CREATE OR REPLACE FUNCTION public.verificar_segredo_cron(s text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'lembretes_cron_secret' AND decrypted_secret = s)
$$;
REVOKE EXECUTE ON FUNCTION public.verificar_segredo_cron(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verificar_segredo_cron(text) TO service_role;

CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- De hora em hora (minuto 2). Troque o endereço se usar outro projeto Supabase.
DO $$ BEGIN
  PERFORM cron.unschedule('enviar-lembretes') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'enviar-lembretes');
END $$;
SELECT cron.schedule('enviar-lembretes', '2 * * * *', $job$
  SELECT net.http_post(
    url := 'https://yreargiqurlwyatlxwjb.supabase.co/functions/v1/enviar-lembretes',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'lembretes_cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$job$);

DO $$ BEGIN
  PERFORM cron.unschedule('limpar-historico-cron') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'limpar-historico-cron');
END $$;
SELECT cron.schedule('limpar-historico-cron', '30 3 * * 0',
  $job$ DELETE FROM cron.job_run_details WHERE end_time < now() - interval '14 days' $job$);

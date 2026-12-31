## Architecture rules
- All app data lives in Supabase tables (schema in supabase/setup.sql) (clientes, servicos, atendimentos, configuracoes) with RLS `user_id = auth.uid()`; why: health data, single owner.
- `src/lib/store.ts` keeps an in-memory copy and serializes awaited cloud writes; why: success only follows persistence and stale sessions cannot restore private data.
- Every app screen lives under `src/routes/_authenticated/` (gate + app shell + idle logout); only login and password recovery pages are public, with no public sign-up.
- Password recovery uses Supabase Auth email links and a public reset page that validates recovery before updating the password; why: forgotten passwords must not require an existing signed-in session.
- Overlapping appointments are blocked both in the app and by a database exclusion constraint with duration-maintenance triggers; service deletion is blocked by a RESTRICT foreign key.

- Authentication emails are sent by Supabase Auth using HTML templates generated from src/lib/email-templates (`bun run emails` → supabase/templates/); why: branding stays consistent with no extra email service.
- Automatic WhatsApp reminders: `supabase/functions/enviar-lembretes` (YCloud API, template `lembrete_atendimento`, pt_BR) runs hourly via pg_cron and sends next-day reminders after each user's `configuracoes.lembrete_hora` until 20h; why: no client device needs to be online. The cron authenticates with a Vault secret checked by `verificar_segredo_cron`; YCloud credentials live only in Edge Function secrets (`YCLOUD_API_KEY`, `YCLOUD_FROM`).
- The app only writes reminder columns when it changed them (`appointmentRows` in store.ts); why: a stale screen must not erase a reminder the server already sent.


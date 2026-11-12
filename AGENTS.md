<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- All app data lives in Lovable Cloud tables (clientes, servicos, atendimentos, configuracoes) with RLS `user_id = auth.uid()`; why: health data, single owner.
- `src/lib/store.ts` keeps an in-memory copy and serializes awaited cloud writes; why: success only follows persistence and stale sessions cannot restore private data.
- Every app screen lives under `src/routes/_authenticated/` (gate + app shell + idle logout); only login and password recovery pages are public, with no public sign-up.
- Password recovery uses Cloud Auth email links and a public reset page that validates recovery before updating the password; why: forgotten passwords must not require an existing signed-in session.
- Overlapping appointments are blocked both in the app and by a database exclusion constraint with duration-maintenance triggers; service deletion is blocked by a RESTRICT foreign key.

- Authentication emails use the managed SDK handler and six React Email templates with shared email-safe brand styles; why: signature checks stay managed and branding remains consistent.
- Clinic summaries derive read-only monthly aggregates from the owner-scoped store through a pure calculation module; why: reuse existing access control without duplicating data or introducing payment records.

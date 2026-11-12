# Real-use clinic system
- [x] Add and verify an owner-only annual clinic summary with totals, monthly averages and monthly breakdown; six tests pass and signed-in desktop/mobile navigation works; no database changes.
- [x] Add email access recovery and a public new-password page; simulated request, invalid-link handling and recovery tests pass.
- [ ] Verify actual recovery email delivery and new-password sign-in — blocked: owner account has not been created.
- [x] Harden cloud saves, session cleanup and appointment rules; 10 tests pass.
- [ ] Verify consent, export, full deletion, reminders and idle logout end-to-end — blocked: no auth account exists.
- [x] Verify all 16 access policies, RLS and private-page redirects to login.
- [x] Deliver security results and account setup instructions; full signed-in verification remains pending.
- [x] Scaffold and brand all six managed authentication email templates in Portuguese.
- [ ] Activate branded auth emails and verify real delivery — blocked: sender DNS verification and publication pending.

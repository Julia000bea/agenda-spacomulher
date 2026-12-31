// Gera os modelos de e-mail em HTML para colar no Supabase
// (Authentication → Emails → Templates). Rode com: bun scripts/gerar-emails.tsx
import * as React from "react";
import { render } from "@react-email/render";
import { writeFileSync } from "node:fs";
import { SignupEmail } from "../src/lib/email-templates/signup";
import { InviteEmail } from "../src/lib/email-templates/invite";
import { MagicLinkEmail } from "../src/lib/email-templates/magic-link";
import { RecoveryEmail } from "../src/lib/email-templates/recovery";
import { EmailChangeEmail } from "../src/lib/email-templates/email-change";
import { ReauthenticationEmail } from "../src/lib/email-templates/reauthentication";

const SITE = "Spaço Mulher";
// Variáveis do Supabase (são substituídas no envio).
const URL = "{{ .ConfirmationURL }}";
const SITE_URL = "{{ .SiteURL }}";
// Recuperação de senha: o link abre direto a página do app, que valida o token.
// Mais confiável que {{ .ConfirmationURL }}: antivírus de e-mail que "visitam" links não queimam o token.
const RESET_URL = "{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery";

const modelos: [string, React.ReactElement][] = [
  ["confirmar-cadastro", <SignupEmail siteName={SITE} siteUrl={SITE_URL} recipient="{{ .Email }}" confirmationUrl={URL} />],
  ["convite", <InviteEmail siteName={SITE} siteUrl={SITE_URL} confirmationUrl={URL} />],
  ["link-magico", <MagicLinkEmail siteName={SITE} confirmationUrl={URL} />],
  ["recuperar-senha", <RecoveryEmail siteName={SITE} confirmationUrl={RESET_URL} />],
  ["trocar-email", <EmailChangeEmail siteName={SITE} oldEmail="{{ .Email }}" email="{{ .Email }}" newEmail="{{ .NewEmail }}" confirmationUrl={URL} />],
  ["reautenticacao", <ReauthenticationEmail token="{{ .Token }}" />],
];

for (const [nome, el] of modelos) {
  // O render escapa as chaves/aspas das variáveis; desfaz para o formato do Supabase.
  const html = (await render(el)).replace(/\{\{ \.(\w+) \}\}/g, "{{ .$1 }}").replace(/%7B%7B%20\.(\w+)%20%7D%7D/g, "{{ .$1 }}");
  writeFileSync(`supabase/templates/${nome}.html`, html);
  console.log("ok", nome, html.includes("{{ .") ? "" : "SEM VARIAVEL!");
}

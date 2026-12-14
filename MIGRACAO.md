# Migração: Lovable → Supabase próprio + Cloudflare (grátis)

O app não depende mais do Lovable. Ele usa:

- **Supabase (plano grátis)**: banco de dados e login, numa conta sua.
- **Cloudflare Workers (plano grátis)**: hospedagem do site. O plano grátis permite uso comercial e aguenta 100 mil acessos por dia.
- **GitHub**: guarda o código e faz um "ping" diário no banco para o Supabase não pausar.

Tempo estimado: 30–45 minutos. Faça na ordem e **só faça o downgrade do Lovable no final**.

---

## 1. Salvar os dados atuais (se houver)

Se já existem clientes ou atendimentos cadastrados no app atual, entre no Lovable → **Cloud → Database**. Exporte cada tabela em CSV: `servicos`, `clientes`, `atendimentos`, `configuracoes`.
Se o app ainda não foi usado de verdade, pule esta etapa.

Baixe também o logo original em alta resolução, abrindo no navegador:
`https://SEU-SITE.lovable.app/__l5e/assets-v1/74e7040c-b2a9-4ab8-943f-8d32b4caee1f/logo.png`
Salve como `public/logo.png` no projeto, substituindo o arquivo provisório.

## 2. Criar o projeto no Supabase

1. Entre em https://supabase.com, crie uma conta e clique em **New project**.
2. Região: **South America (São Paulo)**. Anote a senha do banco num lugar seguro.
3. Depois que o projeto for criado, vá em **SQL Editor → New query**. Cole todo o conteúdo de `supabase/setup.sql` e clique em **Run**. A resposta esperada é "Success. No rows returned".

## 3. Configurar o login

Todos estes passos ficam em **Authentication**:

1. **Sign In / Providers**: desligue **Allow new users to sign up**. Só a dona da clínica pode entrar, e não existe cadastro público.
2. **Users → Add user → Create new user**: coloque o e-mail e a senha da dona e marque **Auto Confirm User**.
3. **URL Configuration** (preencha depois do passo 5, quando tiver o endereço do site):
   - **Site URL**: `https://agenda-spaco-mulher.SEU-SUBDOMINIO.workers.dev` (sem barra no final). **Esse campo é essencial**: o link do e-mail de "Esqueci minha senha" é montado a partir dele.
   - **Redirect URLs**: adicione `https://agenda-spaco-mulher.SEU-SUBDOMINIO.workers.dev/reset-password` e `http://localhost:3000/**`
4. **Emails → Templates**: para cada modelo, cole o HTML da pasta `supabase/templates/` e defina o assunto:

   | Modelo no Supabase | Arquivo | Assunto |
   |---|---|---|
   | Reset Password | `recuperar-senha.html` | Recuperar acesso — Spaço Mulher |
   | Confirm signup | `confirmar-cadastro.html` | Confirme seu e-mail — Spaço Mulher |
   | Invite user | `convite.html` | Convite de acesso — Spaço Mulher |
   | Magic Link | `link-magico.html` | Seu link de acesso — Spaço Mulher |
   | Change Email Address | `trocar-email.html` | Confirme seu novo e-mail — Spaço Mulher |
   | Reauthentication | `reautenticacao.html` | Código de verificação — Spaço Mulher |

   O mais importante é o **Reset Password**, usado no "Esqueci minha senha".

> **Atenção ao "Esqueci minha senha":** o envio de e-mails que já vem no Supabase é só para testes. Ele envia poucos e-mails por hora e só para endereços da equipe do projeto no Supabase. Para que a dona receba o e-mail de recuperação de senha, faça uma destas opções:
> - (mais simples) convide o e-mail dela em **Organization → Team**; ou
> - (recomendado) configure um SMTP grátis, como o Resend (3.000 e-mails/mês), em **Authentication → Emails → SMTP Settings**.

## 4. O código no GitHub

O código já está no seu repositório `agenda-spacomulher`, na branch **`sem-lovable`**. A branch `main` continua sendo a do Lovable até você terminar a troca, então o app atual não muda enquanto você testa.

Em **Settings → Secrets and variables → Actions → New repository secret**, crie dois segredos:
- `SUPABASE_URL`: em Supabase → Project Settings → API → Project URL
- `SUPABASE_PUBLISHABLE_KEY`: na mesma tela, a chave **publishable** (começa com `sb_publishable_`)

Com isso, o GitHub faz uma chamada diária ao banco para o Supabase grátis não pausar. O GitHub só roda essa rotina diária a partir da `main`, então ela começa a funcionar no passo 8.

## 5. Publicar na Cloudflare

1. Crie uma conta em https://dash.cloudflare.com.
2. Vá em **Workers & Pages → Create → Import a repository** e conecte o GitHub. Escolha o repositório `agenda-spacomulher`.
3. Configure:
   - **Project name**: `agenda-spaco-mulher` (precisa ser exatamente esse nome)
   - **Branch de produção**: `sem-lovable` (depois do passo 8, troque para `main`)
   - **Build command**: `bun install && bun run build`
   - **Deploy command**: `bun run deploy`
   - **Build variables** (em "Advanced settings"):
     - `VITE_SUPABASE_URL` = Project URL do Supabase
     - `VITE_SUPABASE_PUBLISHABLE_KEY` = chave publishable do Supabase
4. Clique em **Deploy**. No fim, aparece o endereço do site (`...workers.dev`). Volte ao passo 3.3 e preencha as URLs no Supabase.

Toda vez que o código mudar no GitHub, a Cloudflare publica de novo sozinha.

**Opcional: sugestões de horário com IA.** Em Cloudflare → seu Worker → **Settings → Variables and Secrets**, adicione o segredo `OPENAI_API_KEY`, criado em platform.openai.com e com alguns dólares de crédito. Sem ele, a agenda funciona normalmente; só o botão de sugestão avisa que o recurso não está ativado.

## 6. Importar os dados antigos (só se você exportou algo no passo 1)

Os IDs de usuário mudam no Supabase novo. Antes de importar, troque nos CSVs a coluna `user_id` pelo ID da nova usuária: em **Authentication → Users**, clique nela e copie o "User UID".

Para não perder a data original dos consentimentos LGPD, rode no SQL Editor antes de importar:

```sql
ALTER TABLE public.clientes DISABLE TRIGGER client_consent;
```

Importe em **Table Editor → tabela → Insert → Import data from CSV**, nesta ordem: `servicos`, `clientes`, `atendimentos`, `configuracoes`. Depois rode:

```sql
ALTER TABLE public.clientes ENABLE TRIGGER client_consent;
```

## 7. Testar

1. Abra o site novo e entre com o e-mail e a senha da dona.
2. Cadastre um serviço, uma cliente e um atendimento. Tente marcar outro atendimento no mesmo horário: o app deve recusar.
3. Teste o lembrete, a tela Resumo, o "Exportar dados" e o "Esqueci minha senha".

## 8. Desligar o Lovable

1. No Lovable, desconecte o GitHub nas configurações de GitHub do projeto e despublique o site antigo. Assim, nada que o Lovable fizer volta para o repositório.
2. No GitHub, abra um Pull Request de `sem-lovable` para `main` e faça o merge.
3. Na Cloudflare, troque a branch de produção para `main`.
4. Faça o downgrade do Lovable para o free (ou cancele).

---

## Para desenvolvedores

```bash
cp .env.example .env   # preencha com os dados do Supabase
bun install
bun run dev            # http://localhost:3000
bun run test
bun run build && bun run start   # testa a versão de produção no runtime da Cloudflare
bun run emails         # regenera supabase/templates/*.html a partir de src/lib/email-templates
```

O que mudou em relação à versão do Lovable:

- `vite.config.ts`: configuração própria. O pacote `@lovable.dev/vite-tanstack-config` foi removido.
- A sugestão de horários usa a OpenAI direto (`OPENAI_API_KEY`), e não mais o gateway do Lovable.
- Os e-mails de login são enviados pelo próprio Supabase com os modelos HTML. A rota `/lovable/email/*` e os pacotes `@lovable.dev/email-js` e `webhooks-js` foram removidos.
- O login do editor do Lovable foi removido; a sessão fica no `localStorage`.
- O logo agora está em `public/logo.png`, e não mais no armazenamento do Lovable.
- Banco: `supabase/setup.sql` junta as duas migrações antigas, com algumas melhorias: índices, `btree_gist` no schema `extensions`, RLS otimizada e a função `ping()`.
- As dependências vêm do npm público. O `bun.lock` antigo apontava para um espelho privado do Lovable.

> **Como publicar sem o Lovable:** veja [MIGRACAO.md](./MIGRACAO.md).

# Clínica Spaço Mulher

Quero criar o protótipo de um sistema de gestão para uma clínica de estética.

CONTEXTO

- A dona do negócio é a única profissional e também faz a recepção. Ela usa o sistema sozinha, principalmente pelo celular.

- O objetivo é substituir caderno/WhatsApp e reduzir faltas dos clientes.

- É um protótipo para validar com ela, então deve ser simples, rápido de usar e focado só no essencial.

FUNCIONALIDADES (somente estas)

1. Agenda

   - Visão do dia, com navegação para dia anterior, próximo e "Hoje".

   - Marcar, remarcar e cancelar atendimentos (também marcar como concluído e reativar um cancelado).

   - Impedir horários que se sobreponham, considerando a duração do serviço.

   - No topo do dia: quantidade de atendimentos e valor previsto.

2. Cadastro de clientes

   - Dados básicos: nome, WhatsApp e data de nascimento.

   - Campo de observações para alergias e contraindicações, com destaque visual na agenda e na lista.

   - Histórico de procedimentos de cada cliente (data, serviço e situação).

   - Busca por nome ou telefone.

3. Catálogo de serviços

   - Nome, duração (em minutos) e preço.

   - Não permitir excluir um serviço que já esteja em algum agendamento.

4. Lembrete por WhatsApp

   - Botão em cada atendimento que abre o WhatsApp (link wa.me) com a mensagem pronta para enviar.

   - Texto editável, com campos automáticos: {nome}, {servico}, {dia} (hoje/amanhã/data) e {hora}.

REQUISITOS DE DESIGN E TÉCNICA

- Interface em português do Brasil, com visual limpo e acolhedor para uma estética (tons suaves, sem aparência de template genérico).

- Mobile first, responsivo, com modo claro e escuro.

- Protótipo em um React + Supabase, sem back-end; os dados ficam salvos no navegador (localStorage), com dados de exemplo.

- Confirmação em dois cliques para exclusões e mensagens de erro claras.

FORA DO ESCOPO (versão 2)

Estoque, comissões, pacotes de sessões, financeiro completo, agendamento online pela cliente, envio automático de WhatsApp e login.

PRÓXIMOS PASSOS PREVISTOS

Banco de dados online (ex.: Supabase), lembretes de amanhã em lista única, horários livres do dia e pacotes de sessões.

## Desenvolvimento

Precisa do [Bun](https://bun.sh). Passo a passo completo de publicação em [MIGRACAO.md](./MIGRACAO.md).

```sh
cp .env.example .env   # preencha com os dados do seu Supabase
bun install
bun run dev            # http://localhost:3000
bun run test
```

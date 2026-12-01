# AmplifyOS-v5

Reestruturação da OS desenvolvida internamente para implementação e criação de novos projetos.
Aqui estão as duas máquinas do atendimento: **aquisição** (lead vira agenciado) e **renovação de contrato**.

> **Assumindo o projeto? Comece por [`docs/PASSAGEM.md`](docs/PASSAGEM.md)**: onde está tudo, contas que trocam de dono e pendências.

## As duas máquinas

### Aquisição: do lead ao agenciado

1. O lead chama no WhatsApp (Chatwoot, caixa 3). A **Bia** (`bia/`) atende, qualifica e confere o perfil no TikTok.
2. As **pontes** (`pontes/`) falam com o Partner Center pelo Chrome logado:
   - pré-validação e listagem de parcerias (`tiktok-ponte`);
   - envio do convite (`tiktok-partner-bridge`).
3. Depois do aceite, o **Cadastro** (`cadastro/`) recebe o formulário, confere o agenciamento e entrega o acesso ao Circle.
4. O vigia das pontes (`cadastro/app/vigia_ponte.py`) avisa por e-mail e Telegram quando uma ponte cai ou precisa de login.

### Renovação de contrato (sem n8n)

1. **Régua no banco** (`bia/sql/renovacao_*.sql`): agenciados a 7–1 dias do fim do contrato entram na fila.
2. **Serviço** (`renovacao/`) no Railway, de hora em hora:
   - prepara a fila;
   - envia o template `renovacao_contrato` às 12h, pela caixa 3, se o envio estiver ligado;
   - fecha o ciclo de quem renovou, saiu ou venceu.
3. Os botões **Quero renovar / Não quero renovar / Tenho dúvidas** são respondidos pelo serviço:
   - "Não quero" → lista de motivos → retenção;
   - dúvidas → a **Bia dos agenciados** (IA, `renovacao/ia.mjs`).
4. **Já sou Amplify** (botão do menu da Bia) → o serviço assume:
   - pede o @ e os 4 últimos dígitos do CPF; a data de nascimento também, se o WhatsApp não for o do cadastro;
   - o banco confere sem que esses dados saiam dele, e o serviço mostra o perfil e a renovação.
5. Tudo fica registrado no Supabase (`renovacao_respostas`, `agenciado_atendimentos`).

## Estrutura

| Pasta | O que é | Onde roda (Railway) |
| --- | --- | --- |
| `bia/` | Bia, a agente de atendimento no WhatsApp (V5) | "Atendimento V5 - Ensaio" |
| `bia/sql/` | Migrations do Supabase (Partner Center, régua e respostas da renovação, Já sou Amplify), cada uma com `test_*.sql` | Supabase |
| `bia/tools/` | Scripts de empacotamento e listagem das releases | local |
| `cadastro/` | Formulário público, conferência do agenciamento, acesso ao Circle, vigia das pontes | "Cadastro" |
| `pontes/` | Pontes do TikTok (Playwright) | "TikTok Agenciamento", "TikTok Pre-validacao", "TikTok Partner Bridge" |
| `renovacao/` | Serviço de renovação de contrato e Bia dos agenciados (Node 22, sem dependências) | "Renovação de contrato" |
| `chatwoot/` | Visual do WhatsApp para o Chatwoot | Chatwoot |
| `amplify-os/` | Painel interno (atendimento ao vivo, saúde da máquina, renovação, agenciados e GMV) | só local por enquanto (falta login Google) |
| `plugins/` | Plugin do Railway para o Claude Code | local |
| `docs/` | Estado do atendimento, notas das releases, fases da renovação e auditorias | — |

## O que está em produção (01/12/2026)

`main` tem tudo. **Nem tudo da `main` está publicado:**

| Peça | No ar | Falta publicar |
| --- | --- | --- |
| Bia | até `aeafe77` (silêncio no "Já sou Amplify") | `820236a`: lembrete de inatividade aos 5 min (era 10) |
| Serviço de renovação | até `aeafe77` (Já sou Amplify completo) | `820236a`: lembrete e encerramento do atendimento parado |
| Supabase | `agenciado_atendimento.sql` até `b083439` | aplicar de novo o arquivo (é idempotente) para o lembrete |
| Envio do alerta de renovação | **desligado** (`RENOVACAO_ENVIO_LIGADO=false`) | ligar junto com o desligamento do fluxo do n8n (item 16, `docs/renovacao/auditoria-27nov.md`) |
| Cadastro e pontes | sim | — |

Detalhes e decisões: `docs/renovacao/` (fases B, D e E; auditoria) e `docs/pontes-sessao-automatica.md`.
Regras da Bia: `docs/bia/constituicao.md` (constituição) e `docs/bia/contexto-ativo.md` (export dos cards ativos no Supabase).

## Branches

- `main` tem o código mais novo. O que já foi publicado está na tabela acima.
- `release/bia-NN`: uma branch por release da Bia, mesclada na `main` em ordem (tag `bia-rNN`).
- `feat/cadastro-*`: uma branch por mudança do Cadastro, mesclada na `main` com `--no-ff`.

Novas mudanças: criar uma branch a partir da `main`, abrir um pull request e mesclar depois de testar.

## Testes

Rodam no GitHub Actions em todo push que mexe na pasta (`.github/workflows/`).

```bash
# Bia (suíte offline: sem rede, sem variáveis)
cd bia && uv run --python 3.12 --with-requirements requirements.txt python review_tests/run_offline.py

# Serviço de renovação
cd renovacao && node --test

# Cadastro
cd cadastro && uv run --with pytest --with "psycopg[binary]" --with-requirements app/requirements.txt python -m pytest -q tests
```

Os testes do Cadastro sobem um PostgreSQL 17 descartável em 127.0.0.1 e aplicam o esquema de `cadastro/sql/esquema-base/` mais as migrations de `cadastro/sql/`. O Postgres é procurado em `CADASTRO_TEST_PG_BIN` (pasta `bin` com `initdb`, `pg_ctl` e `psql`) ou no `PATH`.

Os `bia/sql/test_*.sql` rodam dentro de uma transação desfeita no fim: aplicam a migration, testam e desfazem tudo.

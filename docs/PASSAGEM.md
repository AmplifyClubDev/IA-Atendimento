# Passagem: atendimento, aquisição e renovação (01/12/2026)

Vitor está saindo da empresa. Este documento diz **onde está tudo**, **o que precisa trocar de dono** e
**o que ficou pendente**. Nada disto depende do computador dele: todo o código e as decisões estão no GitHub.

Comece por aqui:

1. `README.md`: as duas máquinas (aquisição e renovação), as pastas e o que está em produção.
2. `docs/bia/constituicao.md`: **a constituição da Bia**, ou seja, como ela atende, o que pode afirmar e o que ainda não está validado.
3. `docs/bia/contexto-ativo.md`: **o contexto ativo da Bia**, com os 20 cards de personalidade, conhecimento e limites que estão no Supabase.

## 1. Onde está o código

| Repositório (GitHub, org `AmplifyClubDev`) | O que tem |
|---|---|
| `IA-Atendimento` (branch `main`) | Bia, Cadastro, pontes do TikTok, serviço de renovação, migrations do Supabase, **Amplify OS** (`amplify-os/`), docs |
| `Hub-AmplifyClub` (branches `main` e `teste`) | O Hub |

- O **Amplify OS** só existia no computador do Vitor. Em 01/12 ele foi trazido para `IA-Atendimento/amplify-os`, com os 7 commits do histórico. Se quiserem, pode virar um repositório próprio.
- `CliniVet` (conta pessoal `Vuheff`) **não** é da Amplify.
- Os segredos **não** estão no GitHub: ficam nas variáveis do Railway (ver `docs/railway.md`).

## 2. Onde roda (Railway)

Projeto `896b1a40-d8b7-4a1b-a7a0-83fda2243933`. A lista completa dos cards está em `docs/railway.md`.

| Serviço | Pasta | ID do serviço |
|---|---|---|
| Bia - Atendimento | `bia/` | `3c5ddbb0-6e7b-4a4c-9351-43f00827fb56` |
| Cadastro (também vigia das pontes) | `cadastro/` | começa com `ebace04d` (ver no painel do Railway) |
| TikTok Agenciamento | `pontes/tiktok-ponte` | `4578735e-0593-4789-ba52-4d93ce178e55` |
| TikTok Pre-validacao | `pontes/tiktok-ponte` | `48eb4503-98f9-4ce2-a6cb-877a2ab5c915` |
| TikTok Partner Bridge | `pontes/tiktok-partner-bridge` | `75161c9b-b63c-4e60-8eb0-a2a8fc101fb4` |
| Renovação de contrato | `renovacao/` | `e2a98282-2335-49da-9a42-9a691f972b50` |

**Como publicar sem o computador do Vitor** (qualquer máquina com Node e o Railway CLI):

```bash
git clone https://github.com/AmplifyClubDev/IA-Atendimento && cd IA-Atendimento
mkdir /tmp/deploy && git -c core.autocrlf=false archive HEAD renovacao | tar -x -C /tmp/deploy
RAILWAY_TOKEN=<token do projeto> railway up /tmp/deploy/renovacao --path-as-root --service <ID> --detach
```

- **Atenção na Bia:** o serviço espera a pasta `bia` **dentro** do pacote. Faça `git archive HEAD bia` e depois `railway up <pasta que contém bia> --path-as-root`.
- **Banco (Supabase `divlvdmsqbwplervsqwu`):** as migrations estão em `bia/sql/`, cada uma com um `test_*.sql`. O teste aplica a migration, confere e desfaz tudo (rodar antes de aplicar).

## 3. Contas e acessos que precisam trocar de dono

**Só o Vitor (ou um admin) consegue fazer isto. Fazer antes de desativar as contas dele**, senão algo para.

| Onde | O que fazer | Risco se não fizer |
|---|---|---|
| GitHub `AmplifyClubDev` | Passar a administração para outra pessoa | Ninguém consegue gerenciar os repositórios |
| Railway | Passar a administração do projeto; **revogar os tokens de projeto criados pelo Vitor** | Perder o controle do deploy |
| Supabase | Passar a administração; **revogar o token pessoal (`sbp_…`) do Vitor** | Perder o acesso ao banco |
| Chatwoot | Conferir **de qual usuário é o `CHATWOOT_API_TOKEN`** (variável compartilhada). Se for do Vitor, trocar por um usuário/token da empresa **antes** de apagar o usuário dele | **A Bia e o serviço de renovação param de responder** |
| OpenAI (`OPENAI_API_KEY`, Bia e renovação) | Conferir de quem é a conta/cobrança | A IA para |
| Meta / WhatsApp Business (WABA da caixa 3, …4456) | Admin do Business Manager; os templates `renovacao_contrato` e `renovacao_confirmada` estão lá | Não dá para editar templates |
| TikTok Partner Center | Saber **qual e-mail faz o login das pontes**. Quando uma ponte pede login de verdade, alguém precisa entrar com esse e-mail | As pontes param (convite, vínculo, pré-validação) |
| Alertas das pontes (serviço Cadastro) | Trocar `ALERTA_EMAIL` e `TELEGRAM_CHAT_ID` (e `TELEGRAM_THREAD_ID`) para quem vai cuidar | Ninguém fica sabendo quando uma ponte cai ou pede login |
| n8n | Passar o acesso; o fluxo de renovação `uA9Wlh6y3ylKCSU8` **ainda envia** pela caixa 3 (18h–23h30) | Ver o item 16 abaixo |
| Gmail do Cadastro (`GMAIL_*`, `SMTP_*`) | Conferir de quem é a conta remetente | Os códigos de e-mail do formulário param |

## 4. O que ficou pendente

**Pronto no código, não publicado** (commit `820236a`):

- Lembrete de atendimento parado aos 5 min:
  - Bia: hoje está em 10+10; o código muda para 5+5;
  - Já sou Amplify: hoje não tem lembrete; o código manda o lembrete aos 5 min e encerra aos 10.
- Para publicar:
  1. rodar `bia/sql/test_agenciado_atendimento.sql` e aplicar `bia/sql/agenciado_atendimento.sql` (pode ser aplicado de novo sem problema);
  2. publicar o serviço de renovação;
  3. publicar a Bia.

**Decisões em aberto:**

1. **Item 16 da renovação:** desligar o fluxo do n8n e, no mesmo momento, ligar `RENOVACAO_ENVIO_LIGADO=true` no serviço (antes das 12h do dia escolhido). Plano em `docs/renovacao/auditoria-27nov.md`.
2. **Categorias:** o card da Bia tem 4 (Start a Diamond); a constituição cita 6 (com Safira e Royal). A Bia responde com as 4.
3. **Botões de renovação no Já sou Amplify:** o código mostra com até 30 dias para o fim; foi pedido 7 dias. Não implementado.

**Não começado:**

- Pedir a renovação no Partner Center automaticamente (Playwright).
- Fase E, o resto: FUP no dia seguinte, resolver conversa parada há 24h, devolver o link do formulário pelo Cadastro.
- Amplify OS no ar: precisa do login Google (@amplifyugc.co) e de um serviço no Railway. Hoje ele só roda local (`amplify-os/README.md`).
- Testes que ainda não foram feitos no WhatsApp: "Não quero renovar" (lista de motivos) e "Quero renovar".

## 5. Mapa dos documentos

| Assunto | Arquivo |
|---|---|
| Constituição e contexto da Bia | `docs/bia/constituicao.md`, `docs/bia/contexto-ativo.md` |
| Cards da Bia (fonte) | `bia/contexto-ia/cards.json`; tela `public.bia_contextos_ativos` |
| Renovação (fases, auditoria, Já sou Amplify) | `docs/renovacao/` |
| Pontes e login automático | `docs/pontes-sessao-automatica.md`, `pontes/README.md` |
| Railway (cards, segredos, webhooks) | `docs/railway.md` |
| Banco | `docs/banco.md`, `docs/renovacao/partner-center-no-banco.md` |
| Estado do atendimento e releases da Bia | `docs/estado-do-atendimento.md`, `docs/bia/releases/` |
| Amplify OS | `amplify-os/README.md`, `docs/amplify-os/` |

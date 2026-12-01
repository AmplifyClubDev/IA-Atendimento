# Amplify OS

Painel interno da Amplify **só de automações e processos**: atendimento da Bia, saúde da máquina (pontes do TikTok,
Bia, Cadastro, coleta do Partner Center), renovação de contrato e agenciados com GMV.
Visual na linha do Amplify Hub (Inter, azul da marca, fundo claro); o conteúdo é todo novo.

## Páginas

| Rota | Página | O que mostra |
|---|---|---|
| `#/` | Início | Hoje (e ontem); **período** à escolha (7/30/90 dias, mês ou datas), métrica e tipo de gráfico (barras, linha, tabela); pirâmide de agenciados por categoria (Start a Diamond, com GMV) e movimento do período por categoria; funil; Partner Center |
| `#/aovivo` | Ao vivo | Quem está sendo atendido agora: **Destaques** (caixa de entrada + ficha da pessoa com contato, jornada, próximo passo e linha do tempo; segue sozinha quem falou por último), quadro por etapa ou lista, cor pelo tempo da última mensagem, destaque de quem mandou mensagem nova, e o que a máquina acabou de fazer. Atualiza a cada 15 s |
| `#/dia/AAAA-MM-DD` | Um dia | Clicando num dia: contatos, origem, quem começou e onde está agora, agenciamentos, movimento no Partner Center, eventos |
| `#/maquina` | Saúde da máquina | As 3 pontes (online, renovando sozinha, precisa de login), Bia, Cadastro, última coleta, conferência com o TikTok |
| `#/atendimento` | Atendimento | Conversas da Bia como planilha: etapa, situação, origem, última mensagem, próximo passo |
| `#/retencao` | Renovação de contrato | Vencem em 7/30 dias, sem pedido, aguardando aceite, aceitas, não aceitas, saindo |
| `#/agenciados` | Agenciados e GMV | Todos os agenciados com categoria, GMV e contrato; total por categoria |

## Como funciona

- `server.mjs` (Node 22, sem dependências) entrega `public/` e as rotas `/api/*`.
- Os dados vêm do **banco da Bia** (Supabase), só leitura, pelas telas `public.*` (`partner_center`,
  `agenciados_renovacao`, `atendimentos`, `origens_por_dia`…). A chave fica **só no servidor**.
- **Fotos de perfil:** as 253 fotos do formulário ficam no bucket privado `cadastro-privado`. O servidor lê o caminho pela tela `public.creators_foto` (só o sistema lê), busca a foto com a chave dele e entrega em `/api/foto/<id>`. A foto nunca fica pública.
- A saúde das pontes vem do `/health` público de cada uma (`mode`, `precisa_login`) e do `/ready` da Bia.
- Front em Preact + htm (sem build), como o Hub: `public/src/pages/*.js`.
- **Sem login ainda:** o servidor só aceita rodar em `127.0.0.1`. Para publicar, falta ligar o login Google.

## Rodar local

```
OS_ENV_FILE=/caminho/fora/do/projeto/amplify-os.env node server.mjs   # http://127.0.0.1:4180
```
O arquivo tem `SUPABASE_URL` e `SUPABASE_SERVICE_KEY`. Nunca colocar esse arquivo nesta pasta (ela sincroniza com a nuvem).

Testes: `npm test`.

## Ainda falta

- Login Google (`@amplifyugc.co`), times e permissões; publicação no Railway.

// Servidor do Amplify OS: entrega a pasta public/ e as rotas /api/* (só leitura do banco da Bia).
// A chave do banco fica só aqui (variável de ambiente). O navegador nunca a recebe.
// Enquanto o login Google não estiver ligado, o servidor só aceita acesso local (127.0.0.1).
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  estadoBia, estadoPonte, funil, minutosDesde, porCategoria, porDia, resumoRenovacao, contarPor,
} from './lib/dados.mjs';

// Local: OS_ENV_FILE aponta para um arquivo KEY=VALOR fora do projeto (a pasta sincroniza com a nuvem).
if (process.env.OS_ENV_FILE) {
  const linhas = (await fs.readFile(process.env.OS_ENV_FILE, 'utf8')).split(/\r?\n/);
  for (const l of linhas) {
    const m = l.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const PORTA = Number(process.env.PORT || 4180);
const HOST = process.env.OS_HOST || '127.0.0.1';
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const LOGIN_LIGADO = process.env.OS_LOGIN === 'google';

if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Defina SUPABASE_URL e SUPABASE_SERVICE_KEY (banco da Bia).');
if (HOST !== '127.0.0.1' && !LOGIN_LIGADO) throw new Error('Sem login, o Amplify OS só roda local (127.0.0.1).');

const PONTES = [
  ['Agenciamento', 'Lê o Partner Center (coleta de hora em hora)', process.env.PONTE_AGENCIAMENTO || 'https://tiktok-agenciamento-production.up.railway.app'],
  ['Pré-validação', 'Confere o @ antes do convite', process.env.PONTE_PREVALIDACAO || 'https://tiktok-pre-validacao-production.up.railway.app'],
  ['Partner Bridge', 'Envia os convites', process.env.PONTE_CONVITES || 'https://tiktok-partner-bridge-production.up.railway.app'],
];
const BIA = process.env.BIA_URL || 'https://atendimento-v5-ensaio-production.up.railway.app';
const CADASTRO = process.env.CADASTRO_URL || 'https://amplify-cadastro.up.railway.app';

async function lerJson(url, timeout = 12000, aceitaErro = false) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(timeout), redirect: 'error' });
    if (!r.ok && !aceitaErro) return null;
    return await r.json();
  } catch {
    return null;
  }
}

// Lê uma tela (view) do banco pelo PostgREST. Só GET; consulta montada aqui, nunca vinda do navegador.
// O Supabase devolve no máximo 1.000 linhas por leitura: sem "limit", lê em páginas até o fim (teto de 20 mil).
const PAGINA = 1000;
async function banco(tela, consulta) {
  const comLimite = /(^|&)limit=/.test(consulta);
  const linhas = [];
  for (let inicio = 0; inicio < 20000; inicio += PAGINA) {
    const url = `${SUPABASE_URL}/rest/v1/${tela}?${consulta}`;
    const r = await fetch(url, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, Accept: 'application/json',
        ...(comLimite ? {} : { Range: `${inicio}-${inicio + PAGINA - 1}`, 'Range-Unit': 'items' }) },
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok && r.status !== 206) throw new Error(`banco ${tela}: ${r.status}`);
    const pagina = await r.json();
    linhas.push(...pagina);
    if (comLimite || pagina.length < PAGINA) break;
  }
  return linhas;
}

// Datas "sem fuso" das telas do banco estão no horário de São Paulo.
const comFusoSP = (v) => (v && !/[zZ]|[+-]\d\d:?\d\d$/.test(v) ? `${v}-03:00` : v);
const diasAtras = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
const texto = (v, max = 80) => String(v || '').trim().slice(0, max);

// Fotos de perfil: caminho no bucket privado "cadastro-privado", por pessoa. Lista em memória por 10 min.
const BUCKET_FOTOS = 'cadastro-privado';
let fotos = { em: 0, mapa: new Map() };
async function mapaFotos() {
  if (Date.now() - fotos.em < 600000) return fotos.mapa;
  const linhas = await banco('creators_foto', 'select=id,foto_ref').catch(() => null);
  if (linhas) fotos = { em: Date.now(), mapa: new Map(linhas.map((l) => [l.id, l.foto_ref])) };
  return fotos.mapa;
}
const CAMINHO_FOTO = /^publico\/[0-9a-f-]{36}\/foto_perfil\/[0-9a-f]{64}\.jpg$/;
async function lerFoto(id) {
  const ref = (await mapaFotos()).get(id);
  if (!ref || !CAMINHO_FOTO.test(ref)) return null;
  const r = await fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/${BUCKET_FOTOS}/${ref}`, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) return null;
  const dados = Buffer.from(await r.arrayBuffer());
  return dados.length <= 5 * 1024 * 1024 ? dados : null;
}

// Nome, @ e WhatsApp da ficha da pessoa (o atendimento só tem o nome depois que ela informa).
async function comFicha(linhas) {
  const ids = [...new Set(linhas.map((l) => l.creator_id).filter((v) => /^[0-9a-f-]{36}$/.test(v || '')))];
  const fichas = new Map();
  for (let i = 0; i < ids.length; i += 100) {
    const lote = await banco('creators', `select=id,nome,tiktok,whatsapp,etapa&id=in.(${ids.slice(i, i + 100).join(',')})`);
    for (const f of lote) fichas.set(f.id, f);
  }
  for (const l of linhas) {
    const f = fichas.get(l.creator_id) || {};
    l.nome = l.nome || f.nome || null;
    l.tiktok = l.tiktok || f.tiktok || null;
    l.whatsapp = f.whatsapp || null;
    l.pessoa_id = l.creator_id || null;
    l.foto = l.creator_id && (await mapaFotos()).has(l.creator_id) ? `/api/foto/${l.creator_id}` : null;
    delete l.creator_id;
  }
  return linhas;
}

// Um dia de São Paulo (AAAA-MM-DD) em instantes UTC: [00:00, 24:00) no fuso -03:00.
const DIA_OK = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
function faixaDoDia(dia) {
  const inicio = new Date(`${dia}T00:00:00-03:00`);
  return [inicio.toISOString(), new Date(inicio.getTime() + 86400000).toISOString()];
}

const ROTAS = {
  async '/api/saude'() {
    const [pontes, bia, cadastro, conferencia, ultimo] = await Promise.all([
      Promise.all(PONTES.map(async ([nome, papel, url]) => estadoPonte(nome, papel, await lerJson(`${url}/health`)))),
      lerJson(`${BIA}/ready`, 12000, true),
      lerJson(`${CADASTRO}/health`),
      banco('agenciados_conferencia', 'select=*').catch(() => []),
      banco('atendimentos', 'select=ultima_mensagem_em&order=ultima_mensagem_em.desc.nullslast&limit=1').catch(() => []),
    ]);
    const c = conferencia[0] || null;
    const coletaMin = c ? minutosDesde(comFusoSP(c.conferido_em)) : null;
    const msgMin = ultimo[0] ? minutosDesde(ultimo[0].ultima_mensagem_em) : null;
    const servicos = [
      estadoBia(bia),
      cadastro?.status === 'ok'
        ? { nome: 'Cadastro', papel: 'Formulário e avisos', estado: 'ok', detalhe: 'No ar' }
        : { nome: 'Cadastro', papel: 'Formulário e avisos', estado: 'fora', detalhe: 'Não respondeu' },
      {
        nome: 'Coleta do Partner Center', papel: 'Banco atualizado de hora em hora',
        estado: coletaMin == null ? 'fora' : coletaMin <= 75 ? 'ok' : 'atencao',
        detalhe: coletaMin == null ? 'Sem coleta' : `Última há ${coletaMin} min`,
      },
    ];
    return {
      pontes, servicos,
      ultimaMensagemMin: msgMin,
      conferencia: c && {
        tiktokVinculados: c.tiktok_vinculados, bancoVinculados: c.banco_vinculados,
        diferenca: c.diferenca_vinculados, saindo: c.banco_desvinculando, pendentes: c.banco_pendentes,
      },
    };
  },

  async '/api/inicio'() {
    const [origens, atend, resumo, agenciados] = await Promise.all([
      banco('origens_por_dia', `select=dia,origem,novos_contatos,chegaram_ao_convite,agenciados,cadastros&dia=gte.${diasAtras(30)}`),
      banco('atendimentos', 'select=etapa,situacao'),
      banco('partner_center_resumo', 'select=estado,parcerias'),
      banco('partner_center', 'select=categoria,gmv_nivel&estado=in.(Vinculado,Saindo)'),
    ]);
    return { dias: porDia(origens), funil: funil(atend), parcerias: resumo, categorias: porCategoria(agenciados) };
  },

  async '/api/atendimentos'(q) {
    const filtros = ['select=creator_id,nome,tiktok,etapa,situacao,origem,inicio_em,ultima_mensagem_em,mensagens,proximo_passo,resumo',
      'order=ultima_mensagem_em.desc.nullslast', 'limit=500'];
    if (q.get('etapa')) filtros.push(`etapa=eq.${encodeURIComponent(texto(q.get('etapa')))}`);
    if (q.get('situacao')) filtros.push(`situacao=eq.${encodeURIComponent(texto(q.get('situacao')))}`);
    const busca = texto(q.get('q')).replace(/[^\p{L}\p{N}._@ -]/gu, '');
    if (busca) filtros.push(`or=(nome.ilike.*${encodeURIComponent(busca)}*,tiktok.ilike.*${encodeURIComponent(busca.replace(/^@/, ''))}*)`);
    const [linhas, todos] = await Promise.all([banco('atendimentos', filtros.join('&')), banco('atendimentos', 'select=situacao')]);
    await comFicha(linhas);
    return { linhas, situacoes: contarPor(todos, 'situacao') };
  },

  async '/api/aovivo'() {
    const desde = new Date(Date.now() - 3 * 3600000).toISOString();
    const [atendendo, eventos] = await Promise.all([
      banco('atendimentos', 'select=creator_id,nome,tiktok,etapa,situacao,origem,inicio_em,ultima_mensagem_em,prazo_em,mensagens,proximo_passo,resumo&situacao=eq.Em%20atendimento&order=ultima_mensagem_em.desc.nullslast'),
      banco('eventos', `select=creator_id,data,evento,etapa,resumo&data=gte.${desde}&order=data.desc&limit=80`),
    ]);
    await Promise.all([comFicha(atendendo), comFicha(eventos)]);
    return { atendendo, eventos, geradoEm: new Date().toISOString() };
  },

  async '/api/periodo'(q) {
    const de = DIA_OK.test(q.get('de') || '') ? q.get('de') : diasAtras(30);
    const ate = DIA_OK.test(q.get('ate') || '') ? q.get('ate') : diasAtras(0);
    const [origens, movimento] = await Promise.all([
      banco('origens_por_dia', `select=dia,origem,novos_contatos,chegaram_ao_convite,agenciados,cadastros&dia=gte.${de}&dia=lte.${ate}`),
      banco('agenciados_movimento_por_categoria', `select=categoria,entraram,sairam,renovaram,pedidos_de_renovacao,pediram_desvinculo&dia=gte.${de}&dia=lte.${ate}`),
    ]);
    const porCat = {};
    for (const m of movimento) {
      const c = porCat[m.categoria] || (porCat[m.categoria] = { categoria: m.categoria, entraram: 0, sairam: 0, renovaram: 0, pedidos: 0, pediramSair: 0 });
      c.entraram += m.entraram; c.sairam += m.sairam; c.renovaram += m.renovaram;
      c.pedidos += m.pedidos_de_renovacao; c.pediramSair += m.pediram_desvinculo;
    }
    return { de, ate, dias: porDia(origens), movimento: Object.values(porCat) };
  },

  async '/api/dia'(q) {
    const dia = q.get('dia') || '';
    if (!DIA_OK.test(dia)) return { erro: 'dia inválido' };
    const [ini, fim] = faixaDoDia(dia);
    const [origens, iniciados, eventos, agenciamentos, movimento] = await Promise.all([
      banco('origens_por_dia', `select=dia,origem,novos_contatos,chegaram_ao_convite,agenciados,cadastros&dia=eq.${dia}`),
      banco('atendimentos', `select=creator_id,nome,tiktok,etapa,situacao,origem,inicio_em,ultima_mensagem_em,mensagens,proximo_passo&inicio_em=gte.${ini}&inicio_em=lt.${fim}&order=inicio_em.asc`),
      banco('eventos', `select=evento&data=gte.${ini}&data=lt.${fim}`),
      banco('agenciamentos', `select=nome,tiktok,situacao,confirmado_em,fonte&confirmado_em=gte.${ini}&confirmado_em=lt.${fim}&order=confirmado_em.asc`),
      banco('agenciados_movimento', `select=quando,tipo,tiktok,categoria,gmv_nivel&dia=eq.${dia}&order=quando.asc`),
    ]);
    await comFicha(iniciados);
    return {
      dia, resumo: porDia(origens)[0] || null, iniciados, porEtapa: contarPor(iniciados, 'etapa'),
      eventos: contarPor(eventos, 'evento'), agenciamentos, movimento,
    };
  },

  // Ficha de uma pessoa: dados, atendimentos e linha do tempo (eventos).
  async '/api/pessoa'(q) {
    const id = q.get('id') || '';
    if (!/^[0-9a-f-]{36}$/.test(id)) return { erro: 'pessoa inválida' };
    const [ficha, atendimentos, eventos] = await Promise.all([
      banco('creators', `select=id,nome,tiktok,whatsapp,email,etapa,atendimento,origem,categoria,cadastro,agenciamento,acesso,primeiro_contato,ultima_mensagem,cadastro_em&id=eq.${id}&limit=1`),
      banco('atendimentos', `select=etapa,situacao,origem,inicio_em,ultima_mensagem_em,prazo_em,mensagens,proximo_passo,resumo,encerramento&creator_id=eq.${id}&order=inicio_em.desc&limit=10`),
      banco('eventos', `select=data,evento,etapa,resumo&creator_id=eq.${id}&order=data.desc&limit=40`),
    ]);
    return { ficha: ficha[0] || null, atendimentos, eventos };
  },

  async '/api/retencao'() {
    const [renovacao, saindo] = await Promise.all([
      banco('agenciados_renovacao', 'select=*&order=dias_para_vencer.asc.nullslast'),
      banco('agenciados_desvinculando', 'select=tiktok,nome,categoria,gmv_nivel,agenciado_em,desvinculo_pedido_em,desvinculo_conclui_em,dias_para_concluir,telefone&order=desvinculo_conclui_em.asc'),
    ]);
    return { resumo: resumoRenovacao(renovacao), renovacao, saindo };
  },

  // Régua de renovação: quem recebe o quê hoje (com motivo quando não pode) e a fila preparada. Só leitura.
  async '/api/regua'() {
    const [regua, fila] = await Promise.all([
      banco('renovacao_regua', 'select=*&order=dias.asc'),
      banco('renovacao_fila', 'select=*&order=previsto_em.desc&limit=500'),
    ]);
    return { regua, fila };
  },

  async '/api/agenciados'() {
    const linhas = await banco('partner_center',
      'select=tiktok,nome,estado,categoria,gmv_nivel,contrato_inicio,contrato_fim,dias_para_vencer,renovacao,atualizado_em,origem_lead&estado=in.(Vinculado,Saindo)&order=gmv_nivel.desc.nullslast');
    return { linhas, categorias: porCategoria(linhas) };
  },
};

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };

function responder(res, codigo, corpo, tipo = 'application/json; charset=utf-8') {
  res.writeHead(codigo, { 'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' });
  res.end(typeof corpo === 'string' || Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo));
}

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return responder(res, 405, { erro: 'só leitura' });
    const foto = url.pathname.match(/^\/api\/foto\/([0-9a-f-]{36})$/);
    if (foto) {
      const dados = await lerFoto(foto[1]);
      if (!dados) return responder(res, 404, { erro: 'sem foto' });
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
      return res.end(dados);
    }
    const rota = ROTAS[url.pathname];
    if (rota) return responder(res, 200, await rota(url.searchParams));
    if (url.pathname.startsWith('/api/')) return responder(res, 404, { erro: 'rota não existe' });
    const alvo = path.normalize(path.join(RAIZ, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
    if (!alvo.startsWith(RAIZ)) return responder(res, 400, { erro: 'caminho inválido' });
    const conteudo = await fs.readFile(alvo).catch(() => null);
    if (!conteudo) return responder(res, 404, 'Não encontrado', 'text/plain; charset=utf-8');
    return responder(res, 200, conteudo, TIPOS[path.extname(alvo)] || 'application/octet-stream');
  } catch (erro) {
    console.error('[amplify-os]', erro.message);
    return responder(res, 502, { erro: 'Não consegui ler os dados agora.' });
  }
});

servidor.listen(PORTA, HOST, () => console.log(`[amplify-os] http://${HOST}:${PORTA}`));

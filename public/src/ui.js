// Peças reaproveitadas: busca de dados, layout, cartões, selos e a tabela tipo planilha.
import { html, useState, useEffect, useMemo } from '../vendor/preact-htm.js';

export function useDados(url, atualizarSeg = 0) {
  const [estado, setEstado] = useState({ carregando: true, dados: null, erro: null });
  useEffect(() => {
    let vivo = true;
    const ler = () => fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((dados) => vivo && setEstado({ carregando: false, dados, erro: null }))
      .catch(() => vivo && setEstado((e) => ({ ...e, carregando: false, erro: 'Não consegui ler os dados agora.' })));
    setEstado((e) => ({ ...e, carregando: true }));
    ler();
    const t = atualizarSeg ? setInterval(ler, atualizarSeg * 1000) : null;
    return () => { vivo = false; if (t) clearInterval(t); };
  }, [url]);
  return estado;
}

export const fmt = {
  n: (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR')),
  rs: (v) => (v == null ? '—' : 'R$ ' + Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 0 })),
  data: (v) => (v ? new Date(String(v).length <= 10 ? v + 'T12:00:00' : v).toLocaleDateString('pt-BR') : '—'),
  dataHora: (v) => (v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'),
  dia: (v) => (v ? new Date(v + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : ''),
};

const MENU = [
  ['VISÃO', [['#/', 'Início'], ['#/aovivo', 'Ao vivo'], ['#/maquina', 'Saúde da máquina']]],
  ['AQUISIÇÃO', [['#/atendimento', 'Conversas']]],
  ['RETENÇÃO', [['#/retencao', 'Renovação de contrato'], ['#/regua', 'Régua de mensagens'], ['#/agenciados', 'Agenciados e GMV']]],
];

export function Layout({ rota, alerta, children }) {
  const [agora, setAgora] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setAgora(new Date()), 30000); return () => clearInterval(t); }, []);
  return html`
    <header class="topo">
      <a class="marca" href="#/">Amplify <span class="os">OS</span></a>
      <span class="espaco"></span>
      <span class="hora">${agora.toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
    </header>
    <div class="casca">
      <nav class="menu">
        ${MENU.map(([grupo, itens]) => html`
          <h6>${grupo}</h6>
          ${itens.map(([href, nome]) => html`
            <a href=${href} class=${rota === href ? 'ativo' : ''}>${nome}
              ${href === '#/maquina' && alerta ? html`<span class=${'ponto cor-' + alerta}></span>` : null}
            </a>`)}`)}
      </nav>
      <main class="conteudo">${children}</main>
    </div>`;
}

export const Titulo = ({ titulo, sub }) => html`<div class="titulo"><h1>${titulo}</h1><p>${sub}</p></div>`;

// Ícones simples (traço), no estilo do painel.
const ICONES = {
  conversa: 'M4 5h16v11H8l-4 4z', pessoa: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 9a7 7 0 0 1 14 0',
  convite: 'M3 6h18v12H3zM3 7l9 6 9-6', check: 'M20 6 9 17l-5-5', raio: 'M13 2 4 14h7l-1 8 9-12h-7z',
  coracao: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  relogio: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', diamante: 'M6 3h12l3 6-9 12L3 9z M3 9h18',
  trofeu: 'M8 4h8v5a4 4 0 0 1-8 0zM5 5H3a3 3 0 0 0 4 4M19 5h2a3 3 0 0 1-4 4M12 13v4M8 21h8', grafico: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  saida: 'M15 3h4v18h-4M10 17l5-5-5-5M15 12H3', renovar: 'M20 11A8 8 0 0 0 6 6L4 8M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4',
  telefone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  pulso: 'M3 12h4l3-8 4 16 3-8h4', funil: 'M3 4h18l-7 8v7l-4 2v-9z',
};
export const Icone = ({ nome, tamanho = 18 }) => html`<svg width=${tamanho} height=${tamanho} viewBox="0 0 24 24" fill="none"
  stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d=${ICONES[nome] || ICONES.pulso} /></svg>`;

// Cartão de número: com cor e ícone fica "preenchido" (azul, verde, rosa, roxo, laranja, ciano).
export const Numero = ({ valor, rotulo, extra, href, cor, icone }) => html`
  <a class=${'cartao numero' + (href ? ' link' : '') + (cor ? ' tile ' + cor : '')} href=${href || null}>
    ${icone ? html`<span class="tile-icone"><${Icone} nome=${icone} /></span>` : null}
    <div class="valor">${valor}</div><div class="rotulo">${rotulo}</div>${extra ? html`<div class="extra">${extra}</div>` : null}
  </a>`;

// Avatar: foto quando houver; senão iniciais numa cor fixa por pessoa.
const CORES_AVATAR = ['#1a56ff', '#ff1f56', '#7c3aed', '#0891b2', '#16a34a', '#d97706', '#db2777', '#4f46e5'];
export function Avatar({ nome, foto, tamanho = 40, canal = true }) {
  const texto = String(nome || '').trim();
  const iniciais = texto.split(/\s+/).filter((p) => /^\p{L}/u.test(p)).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  let h = 0; for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const fundo = iniciais ? CORES_AVATAR[h % CORES_AVATAR.length] : '#9aa6bf';
  return html`<span class="avatar" style=${`width:${tamanho}px;height:${tamanho}px;font-size:${Math.round(tamanho * 0.38)}px;background:${fundo}`}>
    ${iniciais || html`<${Icone} nome="pessoa" tamanho=${Math.round(tamanho * 0.5)} />`}
    ${foto ? html`<img src=${foto} alt="" loading="lazy" onError=${(e) => { e.target.style.display = 'none'; }} />` : null}${canal ? html`<i class="canal-wpp"></i>` : null}</span>`;
}

// Etiquetas coloridas por etapa, origem ou categoria.
const COR_ETIQUETA = {
  'Conhecer': 'azul', 'Qualificação': 'roxo', 'Formulário': 'laranja', 'Validação': 'ciano', 'Convite': 'rosa',
  'Cadastro confirmado': 'verde', 'Anúncio': 'rosa', 'Não informado': 'cinza', 'Start': 'azul', 'Silver': 'cinza',
  'Gold': 'laranja', 'Diamond': 'roxo',
};
export const Etiqueta = ({ texto, cor }) => (texto ? html`<span class=${'etiqueta ' + (cor || COR_ETIQUETA[texto] || 'cinza')}>${texto}</span>` : null);

const NOMES_SELO = { ok: 'Online', atencao: 'Atenção', fora: 'Fora do ar', login: 'Precisa de login', renovando: 'Renovando sozinha' };
export const Selo = ({ estado, texto }) => html`<span class=${'selo ' + (estado || 'neutro')}>${texto || NOMES_SELO[estado] || estado}</span>`;

export function Estado({ carregando, erro, dados }) {
  if (erro && !dados) return html`<div class="cartao erro">${erro}</div>`;
  if (carregando && !dados) return html`<div class="cartao carregando">Carregando…</div>`;
  return null;
}

// Planilha: colunas [{chave, titulo, num, render}], busca em texto, ordenação por clique no cabeçalho.
export function Planilha({ linhas, colunas, busca = '', camposBusca = [], ordemInicial }) {
  const [ordem, setOrdem] = useState(ordemInicial || null);
  const filtradas = useMemo(() => {
    const b = busca.trim().toLowerCase().replace(/^@/, '');
    let saida = b ? linhas.filter((l) => camposBusca.some((c) => String(l[c] || '').toLowerCase().includes(b))) : linhas;
    if (ordem) {
      const [chave, dir] = ordem;
      saida = [...saida].sort((a, z) => {
        const x = a[chave], y = z[chave];
        if (x == null) return 1; if (y == null) return -1;
        return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'pt-BR')) * dir;
      });
    }
    return saida;
  }, [linhas, busca, ordem]);
  const clicar = (chave) => setOrdem((o) => (o && o[0] === chave ? [chave, -o[1]] : [chave, 1]));
  return html`
    <p class="contagem">${fmt.n(filtradas.length)} ${filtradas.length === 1 ? 'linha' : 'linhas'}</p>
    <div class="planilha">
      ${filtradas.length === 0 ? html`<div class="vazio">Nada para mostrar com esses filtros.</div>` : html`
      <table>
        <thead><tr>${colunas.map((c) => html`<th onClick=${() => clicar(c.chave)}>${c.titulo}${ordem && ordem[0] === c.chave ? (ordem[1] > 0 ? ' ↑' : ' ↓') : ''}</th>`)}</tr></thead>
        <tbody>${filtradas.slice(0, 1500).map((l) => html`<tr>${colunas.map((c) => html`<td class=${c.num ? 'num' : ''}>${c.render ? c.render(l) : (l[c.chave] ?? '—')}</td>`)}</tr>`)}</tbody>
      </table>`}
    </div>`;
}

export const Abas = ({ opcoes, valor, mudar }) => html`
  <div class="abas">${opcoes.map(([v, nome]) => html`<button class=${'aba' + (valor === v ? ' ativa' : '')} onClick=${() => mudar(v)}>${nome}</button>`)}</div>`;

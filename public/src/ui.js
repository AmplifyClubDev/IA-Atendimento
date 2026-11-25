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
  ['RETENÇÃO', [['#/retencao', 'Renovação de contrato'], ['#/agenciados', 'Agenciados e GMV']]],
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

export const Numero = ({ valor, rotulo, extra, href }) => html`
  <a class=${'cartao numero' + (href ? ' link' : '')} href=${href || null}>
    <div class="valor">${valor}</div><div class="rotulo">${rotulo}</div>${extra ? html`<div class="extra">${extra}</div>` : null}
  </a>`;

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

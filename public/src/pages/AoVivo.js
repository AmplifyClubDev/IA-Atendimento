// Ao vivo: quem está sendo atendido agora, em que etapa, e o que acabou de acontecer. Atualiza a cada 15 s.
import { html, useState, useEffect, useRef } from '../../vendor/preact-htm.js';
import { Titulo, Estado, Abas, Selo, Numero, Avatar, useDados, fmt } from '../ui.js';
import { Destaques } from './Destaques.js';

const ETAPAS = ['Conhecer', 'Qualificação', 'Formulário', 'Validação', 'Convite', 'Cadastro confirmado'];
const JANELAS = [['15', 'Últimos 15 min'], ['60', 'Última hora'], ['180', 'Últimas 3 h'], ['', 'Todos em atendimento']];

const minutos = (iso) => (iso ? Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)) : null);
function ha(iso) {
  const m = minutos(iso);
  if (m == null) return '—';
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  if (m < 1440) return `há ${Math.floor(m / 60)} h ${m % 60} min`;
  return `há ${Math.floor(m / 1440)} d`;
}
const chave = (l) => `${l.whatsapp || l.tiktok || l.nome}|${l.inicio_em}`;
const calor = (iso) => { const m = minutos(iso); return m == null ? '' : m <= 5 ? 'quente' : m <= 30 ? 'morno' : ''; };

const Pessoa = ({ l, mudou }) => html`
  <div class=${'ficha ' + calor(l.ultima_mensagem_em) + (mudou ? ' mudou' : '')}>
    <div class="ficha-topo"><b>${l.nome || 'Ainda sem nome'}</b><span class="tempo">${ha(l.ultima_mensagem_em)}</span></div>
    <div class="ficha-sub">${[l.tiktok ? '@' + String(l.tiktok).replace(/^@/, '') : '', l.whatsapp].filter(Boolean).join(' · ')}</div>
    <div class="ficha-passo">${l.proximo_passo || '—'}</div>
    <div class="ficha-rodape"><span>${fmt.n(l.mensagens)} msgs</span><span>${l.origem || ''}</span><span>começou ${ha(l.inicio_em)}</span></div>
  </div>`;

export function AoVivoPage() {
  const estado = useDados('/api/aovivo', 15);
  const [janela, setJanela] = useState('60');
  const [visao, setVisao] = useState('destaques');
  const [busca, setBusca] = useState('');
  const [, tique] = useState(0);
  const anteriores = useRef(new Map());
  const [mudaram, setMudaram] = useState(new Set());
  useEffect(() => { const t = setInterval(() => tique((x) => x + 1), 5000); return () => clearInterval(t); }, []);

  const d = estado.dados;
  // Destaca quem mandou mensagem nova desde a última atualização.
  useEffect(() => {
    if (!d) return;
    const novos = new Set();
    for (const l of d.atendendo) {
      const k = chave(l), antes = anteriores.current.get(k);
      if (antes !== undefined && antes !== l.ultima_mensagem_em) novos.add(k);
      anteriores.current.set(k, l.ultima_mensagem_em);
    }
    setMudaram(novos);
  }, [d]);

  const b = busca.trim().toLowerCase().replace(/^@/, '');
  const lista = d ? d.atendendo.filter((l) => (!janela || (minutos(l.ultima_mensagem_em) ?? 1e9) <= Number(janela))
    && (!b || [l.nome, l.tiktok, l.whatsapp].some((v) => String(v || '').toLowerCase().includes(b)))) : [];
  const porEtapa = Object.fromEntries(ETAPAS.map((e) => [e, lista.filter((l) => l.etapa === e)]));
  const outras = lista.filter((l) => !ETAPAS.includes(l.etapa));
  if (outras.length) porEtapa['Outras'] = outras;
  const agora5 = d ? d.atendendo.filter((l) => (minutos(l.ultima_mensagem_em) ?? 1e9) <= 5).length : 0;

  return html`
    <div class="titulo-linha">
      <${Titulo} titulo="Ao vivo" sub="Quem está sendo atendido agora e o que acabou de acontecer. Atualiza sozinho a cada 15 segundos." />
      <div class="aovivo-status"><span class="pulso"></span>${d ? 'Atualizado ' + ha(d.geradoEm) : 'Conectando…'}</div>
    </div>
    <${Estado} ...${estado} />
    ${d && html`
      <div class="grade">
        <${Numero} cor="verde" icone="pulso" valor=${fmt.n(agora5)} rotulo="Falando agora (últimos 5 min)" />
        <${Numero} cor="azul" icone="conversa" valor=${fmt.n(lista.length)} rotulo="No filtro escolhido" />
        <${Numero} cor="roxo" icone="pessoa" valor=${fmt.n(d.atendendo.length)} rotulo="Em atendimento (total)" />
        <${Numero} cor="rosa" icone="raio" valor=${fmt.n(d.eventos.length)} rotulo="Acontecimentos nas últimas 3 h" />
      </div>
      <div class="barra-filtros">
        <${Abas} valor=${janela} mudar=${setJanela} opcoes=${JANELAS} />
        <${Abas} valor=${visao} mudar=${setVisao} opcoes=${[['destaques', 'Destaques'], ['quadro', 'Quadro'], ['lista', 'Lista']]} />
        <input class="busca" placeholder="Buscar por nome, @ ou WhatsApp" value=${busca} onInput=${(e) => setBusca(e.target.value)} />
      </div>
      ${visao === 'destaques' ? html`<${Destaques} lista=${lista} mudaram=${mudaram} chave=${chave} />` : html`
      <div class="aovivo">
        <div class="aovivo-principal">
          ${visao === 'quadro' ? html`
            <div class="quadro">${Object.entries(porEtapa).map(([etapa, pessoas]) => html`
              <div class="coluna">
                <div class="coluna-topo"><span>${etapa}</span><b>${pessoas.length}</b></div>
                <div class="coluna-corpo">
                  ${pessoas.length ? pessoas.map((l) => html`<${Pessoa} key=${chave(l)} l=${l} mudou=${mudaram.has(chave(l))} />`)
                    : html`<div class="coluna-vazia">Ninguém aqui</div>`}
                </div>
              </div>`)}</div>`
          : html`
            <div class="planilha"><table>
              <thead><tr><th>Pessoa</th><th>Etapa</th><th>Última mensagem</th><th>Msgs</th><th>Origem</th><th>Próximo passo</th></tr></thead>
              <tbody>${lista.map((l) => html`<tr class=${mudaram.has(chave(l)) ? 'mudou' : ''}>
                <td><div class="pessoa"><b>${l.nome || 'Ainda sem nome'}</b><span>${l.whatsapp || ''}</span></div></td>
                <td>${l.etapa}</td><td><span class=${'tempo ' + calor(l.ultima_mensagem_em)}>${ha(l.ultima_mensagem_em)}</span></td>
                <td class="num">${fmt.n(l.mensagens)}</td><td>${l.origem || '—'}</td><td>${l.proximo_passo || '—'}</td></tr>`)}</tbody>
            </table></div>`}
        </div>
        <aside class="feed cartao">
          <h2>Acontecendo agora</h2>
          ${d.eventos.length ? d.eventos.map((e) => html`
            <div class="feed-item">
              <div class="feed-topo"><${Selo} estado=${/falha|erro/i.test(e.evento) ? 'fora' : /confirmado|entregue|aceito/i.test(e.evento) ? 'ok' : 'neutro'} texto=${e.evento} /><span class="tempo">${ha(e.data)}</span></div>
              <div class="feed-quem" style="display:flex;gap:8px;align-items:center"><${Avatar} nome=${e.nome} foto=${e.foto} tamanho=${24} canal=${false} />${e.nome || e.whatsapp || 'Sem nome'}${e.etapa ? ' · ' + e.etapa : ''}</div>
            </div>`) : html`<div class="vazio">Nada nas últimas 3 horas.</div>`}
        </aside>
      </div>`}`}`;
}

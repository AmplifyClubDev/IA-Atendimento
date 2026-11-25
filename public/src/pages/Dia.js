// Um dia por dentro: números, origem, quem começou atendimento (e em que etapa está), agenciamentos,
// movimento no Partner Center e tudo que a máquina registrou.
import { html, useState } from '../../vendor/preact-htm.js';
import { Titulo, Numero, Estado, Planilha, Abas, Selo, useDados, fmt } from '../ui.js';

const ETAPAS = ['Conhecer', 'Qualificação', 'Formulário', 'Validação', 'Convite', 'Cadastro confirmado'];
const somaDias = (dia, n) => { const d = new Date(dia + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const hojeSP = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const TIPO = { entrou: 'Entrou', voltou: 'Voltou', saiu: 'Saiu', renovou: 'Renovou', mudou_nivel: 'Mudou de nível',
  pediu_desvinculo: 'Pediu para sair', cancelou_desvinculo: 'Desistiu de sair', pedido_renovacao: 'Recebeu pedido de renovação' };

export function DiaPage({ dia }) {
  const estado = useDados('/api/dia?dia=' + dia, 120);
  const [aba, setAba] = useState('pessoas');
  const [etapa, setEtapa] = useState('');
  const [busca, setBusca] = useState('');
  const d = estado.dados;
  const r = d?.resumo || { contatos: 0, convites: 0, agenciados: 0, cadastros: 0, origens: {} };
  const nomeDia = new Date(dia + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const pessoas = d ? d.iniciados.filter((l) => !etapa || l.etapa === etapa) : [];
  const colunas = [
    { chave: 'nome', titulo: 'Pessoa', render: (l) => html`<div class="pessoa"><b>${l.nome || 'Ainda sem nome'}</b><span>${[l.tiktok ? '@' + String(l.tiktok).replace(/^@/, '') : '', l.whatsapp].filter(Boolean).join(' · ')}</span></div>` },
    { chave: 'inicio_em', titulo: 'Começou', render: (l) => fmt.dataHora(l.inicio_em) },
    { chave: 'etapa', titulo: 'Etapa agora' },
    { chave: 'situacao', titulo: 'Situação' },
    { chave: 'origem', titulo: 'Origem' },
    { chave: 'mensagens', titulo: 'Msgs', num: true },
    { chave: 'ultima_mensagem_em', titulo: 'Última mensagem', render: (l) => fmt.dataHora(l.ultima_mensagem_em) },
  ];
  return html`
    <div class="barra-filtros" style="justify-content:space-between">
      <a class="voltar" href="#/">← Voltar ao Início</a>
      <div class="periodo">
        <button class="aba" onClick=${() => { location.hash = '#/dia/' + somaDias(dia, -1); }}>← Dia anterior</button>
        <input type="date" value=${dia} max=${hojeSP()} onChange=${(e) => e.target.value && (location.hash = '#/dia/' + e.target.value)} />
        ${dia < hojeSP() ? html`<button class="aba" onClick=${() => { location.hash = '#/dia/' + somaDias(dia, 1); }}>Próximo dia →</button>` : null}
      </div>
    </div>
    <${Titulo} titulo=${nomeDia.charAt(0).toUpperCase() + nomeDia.slice(1)} sub="Tudo o que aconteceu nesse dia (horário de Brasília)." />
    <${Estado} ...${estado} />
    ${d && html`
      <div class="grade">
        <${Numero} valor=${fmt.n(r.contatos)} rotulo="Contatos novos" />
        <${Numero} valor=${fmt.n(d.iniciados.length)} rotulo="Começaram atendimento" />
        <${Numero} valor=${fmt.n(r.convites)} rotulo="Chegaram ao convite" />
        <${Numero} valor=${fmt.n(r.agenciados)} rotulo="Agenciamentos" />
        <${Numero} valor=${fmt.n(r.cadastros)} rotulo="Cadastros" />
      </div>
      <div class="duas">
        <div class="cartao secao"><h2>De onde vieram</h2>
          <div class="lista-simples">${Object.entries(r.origens || {}).sort((a, b) => b[1] - a[1]).map(([o, n]) => html`<div><span>${o}</span><b>${fmt.n(n)}</b></div>`)}
            ${Object.keys(r.origens || {}).length ? null : html`<div><span>Sem contatos nesse dia</span></div>`}</div>
        </div>
        <div class="cartao secao"><h2>Onde estão agora (quem começou nesse dia)</h2>
          <div class="lista-simples">${ETAPAS.map((e) => html`<div style="cursor:pointer" onClick=${() => { setEtapa(e); setAba('pessoas'); }}>
            <span>${e}</span><b>${fmt.n(d.porEtapa[e] || 0)}</b></div>`)}</div>
        </div>
      </div>
      <div class="barra-filtros">
        <${Abas} valor=${aba} mudar=${setAba} opcoes=${[['pessoas', `Pessoas (${d.iniciados.length})`], ['agenciamentos', `Agenciamentos (${d.agenciamentos.length})`],
          ['movimento', `Partner Center (${d.movimento.length})`], ['eventos', 'O que a máquina fez']]} />
        ${aba === 'pessoas' ? html`
          <select value=${etapa} onChange=${(e) => setEtapa(e.target.value)}><option value="">Todas as etapas</option>${ETAPAS.map((e) => html`<option value=${e}>${e}</option>`)}</select>
          <input class="busca" placeholder="Buscar por nome, @ ou WhatsApp" value=${busca} onInput=${(e) => setBusca(e.target.value)} />` : null}
      </div>
      ${aba === 'pessoas' ? html`<${Planilha} linhas=${pessoas} colunas=${colunas} busca=${busca} camposBusca=${['nome', 'tiktok', 'whatsapp']} />` : null}
      ${aba === 'agenciamentos' ? html`<${Planilha} linhas=${d.agenciamentos} colunas=${[
        { chave: 'nome', titulo: 'Agenciado', render: (l) => html`<div class="pessoa"><b>${l.nome || '—'}</b><span>${l.tiktok ? '@' + String(l.tiktok).replace(/^@/, '') : ''}</span></div>` },
        { chave: 'confirmado_em', titulo: 'Confirmado', render: (l) => fmt.dataHora(l.confirmado_em) },
        { chave: 'situacao', titulo: 'Situação' }, { chave: 'fonte', titulo: 'Fonte' }]} />` : null}
      ${aba === 'movimento' ? html`<${Planilha} linhas=${d.movimento} colunas=${[
        { chave: 'quando', titulo: 'Quando', render: (l) => fmt.dataHora(l.quando) },
        { chave: 'tipo', titulo: 'O que houve', render: (l) => html`<${Selo} estado=${l.tipo === 'saiu' || l.tipo === 'pediu_desvinculo' ? 'fora' : l.tipo === 'entrou' || l.tipo === 'renovou' ? 'ok' : 'neutro'} texto=${TIPO[l.tipo] || l.tipo} />` },
        { chave: 'tiktok', titulo: 'Agenciado' }, { chave: 'categoria', titulo: 'Categoria' },
        { chave: 'gmv_nivel', titulo: 'GMV', num: true, render: (l) => fmt.rs(l.gmv_nivel) }]} />` : null}
      ${aba === 'eventos' ? html`<div class="cartao"><div class="lista-simples">
        ${Object.entries(d.eventos).sort((a, b) => b[1] - a[1]).map(([e, n]) => html`<div><span>${e}</span><b>${fmt.n(n)}</b></div>`)}
        ${Object.keys(d.eventos).length ? null : html`<div><span>Nada registrado</span></div>`}</div></div>` : null}`}`;
}

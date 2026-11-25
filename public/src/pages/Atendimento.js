// Atendimento: as conversas da Bia como planilha (últimas 500 por atividade), com filtro de etapa e situação.
import { html, useState } from '../../vendor/preact-htm.js';
import { Titulo, Estado, Planilha, Abas, Selo, useDados, fmt } from '../ui.js';

const ETAPAS = ['Conhecer', 'Qualificação', 'Formulário', 'Validação', 'Convite', 'Cadastro confirmado'];
const SITUACAO = { 'Em atendimento': 'ok', 'Prazo encerrado': 'atencao', 'Encerrado': 'neutro' };

export function AtendimentoPage() {
  const [situacao, setSituacao] = useState('Em atendimento');
  const [etapa, setEtapa] = useState('');
  const [busca, setBusca] = useState('');
  const q = new URLSearchParams({ ...(situacao ? { situacao } : {}), ...(etapa ? { etapa } : {}) });
  const estado = useDados('/api/atendimentos?' + q, 120);
  const d = estado.dados;
  const s = d?.situacoes || {};
  const colunas = [
    { chave: 'nome', titulo: 'Pessoa', render: (l) => html`<div class="pessoa"><b>${l.nome || 'Ainda sem nome'}</b>
      <span>${[l.tiktok ? '@' + String(l.tiktok).replace(/^@/, '') : '', l.whatsapp || ''].filter(Boolean).join(' · ')}</span></div>` },
    { chave: 'etapa', titulo: 'Etapa' },
    { chave: 'situacao', titulo: 'Situação', render: (l) => html`<${Selo} estado=${SITUACAO[l.situacao] || 'neutro'} texto=${l.situacao} />` },
    { chave: 'origem', titulo: 'Origem' },
    { chave: 'mensagens', titulo: 'Mensagens', num: true },
    { chave: 'ultima_mensagem_em', titulo: 'Última mensagem', render: (l) => fmt.dataHora(l.ultima_mensagem_em) },
    { chave: 'inicio_em', titulo: 'Início', render: (l) => fmt.data(l.inicio_em) },
    { chave: 'proximo_passo', titulo: 'Próximo passo', render: (l) => html`<span title=${l.resumo || ''}>${l.proximo_passo || '—'}</span>` },
  ];
  return html`
    <${Titulo} titulo="Atendimento" sub="Conversas da Bia no WhatsApp: em que etapa cada pessoa está e quando falou pela última vez." />
    <div class="barra-filtros">
      <${Abas} valor=${situacao} mudar=${setSituacao} opcoes=${[
        ['Em atendimento', `Em atendimento (${fmt.n(s['Em atendimento'] || 0)})`],
        ['Prazo encerrado', `Prazo encerrado (${fmt.n(s['Prazo encerrado'] || 0)})`],
        ['Encerrado', `Encerrados (${fmt.n(s['Encerrado'] || 0)})`],
        ['', 'Todos']]} />
      <select value=${etapa} onChange=${(e) => setEtapa(e.target.value)}>
        <option value="">Todas as etapas</option>${ETAPAS.map((x) => html`<option value=${x}>${x}</option>`)}
      </select>
      <input class="busca" placeholder="Buscar por nome ou @" value=${busca} onInput=${(e) => setBusca(e.target.value)} />
    </div>
    <${Estado} ...${estado} />
    ${d && html`<${Planilha} linhas=${d.linhas} colunas=${colunas} busca=${busca} camposBusca=${['nome', 'tiktok', 'whatsapp']} />
      <p class="contagem" style="margin-top:8px">Mostra as 500 conversas com atividade mais recente nesse filtro.</p>`}`;
}

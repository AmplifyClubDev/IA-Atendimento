// Régua de renovação: quem recebe qual mensagem hoje (e por que alguns não recebem) e a fila preparada.
// Nada aqui envia mensagem: o envio só é ligado depois da aprovação.
import { html, useState } from '../../vendor/preact-htm.js';
import { Titulo, Numero, Estado, Planilha, Abas, Selo, Etiqueta, useDados, fmt } from '../ui.js';

const ETAPA = { convite: 'Convite para renovar', semana: '7 dias antes', lembrete: 'Lembrete', hoje: 'No dia', confirmada: 'Renovou' };
const COR_ETAPA = { convite: 'roxo', semana: 'azul', lembrete: 'laranja', hoje: 'rosa', confirmada: 'verde' };
const SITUACAO = { previsto: 'atencao', enviado: 'ok', falhou: 'fora', cancelado: 'neutro' };

export function ReguaPage() {
  const estado = useDados('/api/regua', 120);
  const [aba, setAba] = useState('pode');
  const [busca, setBusca] = useState('');
  const d = estado.dados;
  const pode = d ? d.regua.filter((r) => !r.motivo && r.etapa) : [];
  const segurado = d ? d.regua.filter((r) => r.motivo && r.etapa) : [];
  const previstos = d ? d.fila.filter((f) => f.situacao === 'previsto') : [];
  const porEtapa = (lista, e) => lista.filter((r) => r.etapa === e).length;
  const pessoa = (l) => html`<div class="pessoa"><b>${l.nome || '—'}</b><span>${[l.tiktok, l.telefone].filter(Boolean).join(' · ')}</span></div>`;
  const colunasRegua = [
    { chave: 'nome', titulo: 'Agenciado', render: pessoa },
    { chave: 'etapa', titulo: 'Etapa', render: (l) => html`<${Etiqueta} texto=${ETAPA[l.etapa] || l.etapa} cor=${COR_ETAPA[l.etapa]} />` },
    { chave: 'contrato_fim', titulo: 'Vence', render: (l) => fmt.data(l.contrato_fim) },
    { chave: 'dias', titulo: 'Dias', num: true },
    { chave: 'tipo_contrato', titulo: 'Contrato', render: (l) => (l.tipo_contrato === 'primeiro' ? '1º (2 meses)' : 'Anual') },
    { chave: 'renovacao', titulo: 'TikTok', render: (l) => l.renovacao || '—' },
    { chave: 'template', titulo: 'Template', render: (l) => html`<code>${l.template || '—'}</code>${l.parametros?.length ? ' · ' + l.parametros.join(', ') : ''}` },
    { chave: 'motivo', titulo: 'Situação', render: (l) => (l.motivo ? html`<${Selo} estado="atencao" texto=${l.motivo} />` : html`<${Selo} estado="ok" texto="Pode enviar" />`) },
    { chave: 'categoria', titulo: 'Categoria', render: (l) => html`<span class=${'cat ' + (l.categoria || '')}>${l.categoria || '—'}</span>` },
  ];
  const colunasFila = [
    { chave: 'nome', titulo: 'Agenciado', render: pessoa },
    { chave: 'etapa', titulo: 'Etapa', render: (l) => html`<${Etiqueta} texto=${ETAPA[l.etapa] || l.etapa} cor=${COR_ETAPA[l.etapa]} />` },
    { chave: 'template', titulo: 'Template', render: (l) => html`<code>${l.template || 'falta template'}</code>` },
    { chave: 'situacao', titulo: 'Situação', render: (l) => html`<${Selo} estado=${SITUACAO[l.situacao]} texto=${l.situacao === 'previsto' ? 'Previsto (envio desligado)' : l.situacao} />` },
    { chave: 'previsto_em', titulo: 'Preparado em', render: (l) => fmt.dataHora(l.previsto_em) },
    { chave: 'contrato_fim', titulo: 'Contrato vence', render: (l) => fmt.data(l.contrato_fim) },
    { chave: 'renovacao_agora', titulo: 'TikTok agora', render: (l) => l.renovacao_agora || '—' },
    { chave: 'motivo', titulo: 'Motivo', render: (l) => l.motivo || '—' },
  ];
  return html`
    <${Titulo} titulo="Régua de renovação" sub="Quem recebe qual mensagem hoje pela caixa 1 e por que alguns ficam de fora. O envio ainda está desligado: nada sai daqui." />
    <${Estado} ...${estado} />
    ${d && html`
      <div class="grade">
        <${Numero} cor="verde" icone="convite" valor=${fmt.n(pode.length)} rotulo="Podem receber hoje" extra=${`1º contrato: ${pode.filter((r) => r.tipo_contrato === 'primeiro').length} · anual: ${pode.filter((r) => r.tipo_contrato === 'anual').length}`} />
        <${Numero} cor="laranja" icone="relogio" valor=${fmt.n(segurado.length)} rotulo="Segurados (com motivo)" />
        <${Numero} cor="azul" icone="check" valor=${fmt.n(previstos.length)} rotulo="Na fila, aguardando o envio ser ligado" />
        <${Numero} cor="escuro" icone="telefone" valor=${fmt.n(segurado.filter((r) => r.motivo === 'Sem telefone').length)} rotulo="Sem telefone" />
      </div>
      <div class="barra-filtros">
        <${Abas} valor=${aba} mudar=${setAba} opcoes=${[['pode', `Podem receber (${pode.length})`], ['segurado', `Segurados (${segurado.length})`], ['fila', `Fila (${d.fila.length})`]]} />
        <input class="busca" placeholder="Buscar por nome, @ ou telefone" value=${busca} onInput=${(e) => setBusca(e.target.value)} />
      </div>
      ${aba === 'fila'
        ? html`<${Planilha} linhas=${d.fila} colunas=${colunasFila} busca=${busca} camposBusca=${['nome', 'tiktok', 'telefone']} />`
        : html`<${Planilha} linhas=${aba === 'pode' ? pode : segurado} colunas=${colunasRegua} busca=${busca} camposBusca=${['nome', 'tiktok', 'telefone']} />`}
      <p class="dica">Régua: uma mensagem quando faltam de 7 a 1 dias, perguntando se a pessoa quer renovar. Template pelo tipo de contrato: renovacao_primeiro_contrato (fim dos 2 meses iniciais) ou renovacao_contrato_anual. Cada contrato recebe uma vez só.</p>`}`;
}

// Retenção: renovação de contrato (a vencer, pedido aguardando, aceito, não aceito, falta receber) e quem está saindo.
import { html, useState } from '../../vendor/preact-htm.js';
import { Titulo, Numero, Estado, Planilha, Abas, Selo, useDados, fmt } from '../ui.js';

const COR = { 'Aguardando aceite': 'atencao', 'Aceita': 'ok', 'Não aceita': 'fora', 'Sem pedido': 'neutro' };
const FILTROS = {
  todos: () => true,
  vence7: (l) => l.situacao === 'Ativo' && l.dias_para_vencer != null && l.dias_para_vencer <= 7,
  falta: (l) => l.situacao === 'Ativo' && l.dias_para_vencer != null && l.dias_para_vencer <= 7 && l.renovacao === 'Sem pedido',
  aguardando: (l) => l.renovacao === 'Aguardando aceite',
  aceita: (l) => l.renovacao === 'Aceita',
  nao: (l) => l.renovacao === 'Não aceita',
};

export function RetencaoPage() {
  const estado = useDados('/api/retencao', 300);
  const [aba, setAba] = useState('vence7');
  const [busca, setBusca] = useState('');
  const d = estado.dados;
  const r = d?.resumo || {};
  const colunas = [
    { chave: 'tiktok', titulo: 'Agenciado', render: (l) => html`<div class="pessoa"><b>${l.nome || '—'}</b><span>${l.tiktok}</span></div>` },
    { chave: 'categoria', titulo: 'Categoria', render: (l) => html`<span class=${'cat ' + (l.categoria || '')}>${l.categoria || '—'}</span>` },
    { chave: 'gmv_nivel', titulo: 'GMV', num: true, render: (l) => fmt.rs(l.gmv_nivel) },
    { chave: 'contrato_fim', titulo: 'Contrato vence', render: (l) => fmt.data(l.contrato_fim) },
    { chave: 'dias_para_vencer', titulo: 'Dias', num: true },
    { chave: 'renovacao', titulo: 'Renovação', render: (l) => html`<${Selo} estado=${COR[l.renovacao] || 'neutro'} texto=${l.renovacao} />` },
    { chave: 'renovacao_pedido_em', titulo: 'Pedido enviado', render: (l) => fmt.dataHora(l.renovacao_pedido_em) },
    { chave: 'renovacao_expira_em', titulo: 'Pedido expira', render: (l) => fmt.dataHora(l.renovacao_expira_em) },
    { chave: 'renovacao_novo_fim', titulo: 'Novo fim', render: (l) => fmt.data(l.renovacao_novo_fim) },
    { chave: 'telefone', titulo: 'Telefone', render: (l) => l.telefone || '—' },
  ];
  const colunasSaindo = [
    { chave: 'tiktok', titulo: 'Agenciado', render: (l) => html`<div class="pessoa"><b>${l.nome || '—'}</b><span>${l.tiktok}</span></div>` },
    { chave: 'categoria', titulo: 'Categoria', render: (l) => html`<span class=${'cat ' + (l.categoria || '')}>${l.categoria || '—'}</span>` },
    { chave: 'gmv_nivel', titulo: 'GMV', num: true, render: (l) => fmt.rs(l.gmv_nivel) },
    { chave: 'agenciado_em', titulo: 'Agenciado em', render: (l) => fmt.data(l.agenciado_em) },
    { chave: 'desvinculo_pedido_em', titulo: 'Pediu para sair', render: (l) => fmt.dataHora(l.desvinculo_pedido_em) },
    { chave: 'dias_para_concluir', titulo: 'Sai em (dias)', num: true },
    { chave: 'telefone', titulo: 'Telefone', render: (l) => l.telefone || '—' },
  ];
  return html`
    <${Titulo} titulo="Renovação de contrato" sub="Quem vence, quem já recebeu o pedido de renovação do TikTok, quem aceitou e quem está saindo." />
    <${Estado} ...${estado} />
    ${d && html`
      <div class="grade">
        <${Numero} valor=${fmt.n(r.vencem7)} rotulo="Vencem em 7 dias" />
        <${Numero} valor=${fmt.n(r.faltaReceber)} rotulo="Vencem em 7 dias sem pedido" extra="Ainda não receberam o pedido de renovação" />
        <${Numero} valor=${fmt.n(r.aguardandoAceite)} rotulo="Pedido aguardando aceite" />
        <${Numero} valor=${fmt.n(r.aceitas)} rotulo="Renovações aceitas" />
        <${Numero} valor=${fmt.n(r.naoAceitas)} rotulo="Não aceitas" />
        <${Numero} valor=${fmt.n(r.vencem30)} rotulo="Vencem em 30 dias" />
        <${Numero} valor=${fmt.n(d.saindo.length)} rotulo="Saindo (pediram desvinculação)" />
      </div>
      <div class="barra-filtros">
        <${Abas} valor=${aba} mudar=${setAba} opcoes=${[['vence7', 'Vencem em 7 dias'], ['falta', 'Sem pedido'], ['aguardando', 'Aguardando aceite'],
          ['aceita', 'Aceitas'], ['nao', 'Não aceitas'], ['todos', 'Até 60 dias'], ['saindo', 'Saindo']]} />
        <input class="busca" placeholder="Buscar por nome ou @" value=${busca} onInput=${(e) => setBusca(e.target.value)} />
      </div>
      ${aba === 'saindo'
        ? html`<${Planilha} linhas=${d.saindo} colunas=${colunasSaindo} busca=${busca} camposBusca=${['nome', 'tiktok']} />`
        : html`<${Planilha} linhas=${d.renovacao.filter(FILTROS[aba])} colunas=${colunas} busca=${busca} camposBusca=${['nome', 'tiktok']} />`}`}`;
}

// Agenciados e GMV: todos os vinculados (e quem está saindo), com categoria, GMV e contrato.
import { html, useState } from '../../vendor/preact-htm.js';
import { Titulo, Numero, Estado, Planilha, Abas, Selo, Etiqueta, useDados, fmt } from '../ui.js';

export function AgenciadosPage() {
  const estado = useDados('/api/agenciados', 600);
  const [categoria, setCategoria] = useState('');
  const [busca, setBusca] = useState('');
  const d = estado.dados;
  const linhas = d ? d.linhas.filter((l) => !categoria || (l.categoria || 'Sem GMV') === categoria) : [];
  const gmvTotal = d ? d.linhas.reduce((s, l) => s + (Number(l.gmv_nivel) || 0), 0) : 0;
  const colunas = [
    { chave: 'tiktok', titulo: 'Agenciado', render: (l) => html`<div class="pessoa"><b>${l.nome || '—'}</b><span>${l.tiktok}</span></div>` },
    { chave: 'categoria', titulo: 'Categoria', render: (l) => html`<span class=${'cat ' + (l.categoria || '')}>${l.categoria || 'Sem GMV'}</span>` },
    { chave: 'gmv_nivel', titulo: 'GMV', num: true, render: (l) => fmt.rs(l.gmv_nivel) },
    { chave: 'estado', titulo: 'Situação', render: (l) => html`<${Selo} estado=${l.estado === 'Saindo' ? 'atencao' : 'ok'} texto=${l.estado} />` },
    { chave: 'contrato_inicio', titulo: 'Início', render: (l) => fmt.data(l.contrato_inicio) },
    { chave: 'contrato_fim', titulo: 'Vence', render: (l) => fmt.data(l.contrato_fim) },
    { chave: 'dias_para_vencer', titulo: 'Dias', num: true },
    { chave: 'renovacao', titulo: 'Renovação', render: (l) => l.renovacao || '—' },
    { chave: 'origem_lead', titulo: 'Origem', render: (l) => html`<${Etiqueta} texto=${l.origem_lead} cor=${l.origem_lead === 'Partner Center' ? 'escuro' : null} />` },
  ];
  return html`
    <${Titulo} titulo="Agenciados e GMV" sub="Todos os agenciados do Partner Center, com categoria Amplify, GMV e contrato. Atualizado de hora em hora." />
    <${Estado} ...${estado} />
    ${d && html`
      <div class="grade">
        <${Numero} valor=${fmt.n(d.linhas.length)} rotulo="Agenciados (com quem está saindo)" />
        <${Numero} valor=${fmt.rs(gmvTotal)} rotulo="GMV somado" extra="GMV do nível no Partner Center" />
        ${d.categorias.map((c) => html`<${Numero} valor=${fmt.n(c.agenciados)} rotulo=${c.categoria} extra=${fmt.rs(c.gmv)} />`)}
      </div>
      <div class="barra-filtros">
        <${Abas} valor=${categoria} mudar=${setCategoria} opcoes=${[['', 'Todas'], ...d.categorias.map((c) => [c.categoria, c.categoria])]} />
        <input class="busca" placeholder="Buscar por nome ou @" value=${busca} onInput=${(e) => setBusca(e.target.value)} />
      </div>
      <${Planilha} linhas=${linhas} colunas=${colunas} busca=${busca} camposBusca=${['nome', 'tiktok']} ordemInicial=${['gmv_nivel', -1]} />`}`;
}

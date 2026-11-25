// Início: o dia de hoje (contatos, convites, agenciamentos), os últimos 14 dias, o funil e o resumo do Partner Center.
import { html } from '../../vendor/preact-htm.js';
import { Titulo, Numero, Estado, Selo, useDados, fmt } from '../ui.js';
import { piorEstado } from './Maquina.js';

const hojeSP = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });

export function InicioPage({ saude }) {
  const estado = useDados('/api/inicio', 300);
  const d = estado.dados;
  const hoje = d?.dias.find((x) => x.dia === hojeSP()) || { contatos: 0, convites: 0, agenciados: 0, cadastros: 0 };
  const ontem = d?.dias.find((x) => x.dia < hojeSP());
  const dias = d ? d.dias.slice(0, 14).reverse() : [];
  const maxDia = Math.max(1, ...dias.map((x) => x.contatos));
  const maxFunil = Math.max(1, ...(d?.funil || []).map((f) => f.total));
  const pc = Object.fromEntries((d?.parcerias || []).map((p) => [p.estado, p.parcerias]));
  const maquina = piorEstado(saude.dados);
  return html`
    <${Titulo} titulo="Início" sub="O que está acontecendo hoje no atendimento e na base de agenciados." />
    <${Estado} ...${estado} />
    ${d && html`
      <div class="grade">
        <${Numero} valor=${fmt.n(hoje.contatos)} rotulo="Contatos hoje" extra=${ontem ? 'Ontem: ' + fmt.n(ontem.contatos) : ''} href="#/atendimento" />
        <${Numero} valor=${fmt.n(hoje.convites)} rotulo="Chegaram ao convite hoje" extra=${ontem ? 'Ontem: ' + fmt.n(ontem.convites) : ''} />
        <${Numero} valor=${fmt.n(hoje.agenciados)} rotulo="Agenciamentos hoje" extra=${ontem ? 'Ontem: ' + fmt.n(ontem.agenciados) : ''} href="#/agenciados" />
        <${Numero} valor=${fmt.n(hoje.cadastros)} rotulo="Cadastros hoje" extra=${ontem ? 'Ontem: ' + fmt.n(ontem.cadastros) : ''} />
        <a class="cartao numero link" href="#/maquina">
          <div class="valor" style="font-size:20px;padding:6px 0">${maquina ? html`<${Selo} estado=${maquina} texto=${maquina === 'ok' ? 'Tudo online' : null} />` : '—'}</div>
          <div class="rotulo">Saúde da máquina</div>
        </a>
      </div>
      <div class="duas">
        <div class="cartao secao"><h2>Últimos 14 dias</h2>
          <div class="colunas">${dias.map((x) => html`
            <div class="col" title=${`${fmt.dia(x.dia)}: ${x.contatos} contatos, ${x.agenciados} agenciamentos`}>
              <span>${x.contatos}</span>
              <div class="b" style=${`height:${Math.round((x.contatos / maxDia) * 110)}px`}></div>
              <span>${fmt.dia(x.dia)}</span>
            </div>`)}</div>
          <p class="contagem" style="margin-top:10px">Barras: contatos novos por dia (passe o mouse para ver os agenciamentos).</p>
        </div>
        <div class="cartao secao"><h2>Funil do atendimento (todas as conversas)</h2>
          <div class="barras">${d.funil.map((f) => html`
            <div class="barra" title=${`${f.emAtendimento} em atendimento agora`}>
              <span>${f.etapa}</span>
              <div class="trilho"><div class="cheio" style=${`width:${(f.total / maxFunil) * 100}%`}></div></div>
              <span class="n">${fmt.n(f.total)}</span>
            </div>`)}</div>
          <p class="contagem" style="margin-top:10px">Em atendimento agora: ${fmt.n(d.funil.reduce((s, f) => s + f.emAtendimento, 0))}</p>
        </div>
      </div>
      <div class="secao"><h2>Partner Center</h2>
        <div class="grade">
          <${Numero} valor=${fmt.n(pc['Vinculado'])} rotulo="Agenciados" href="#/agenciados" />
          <${Numero} valor=${fmt.n(pc['Saindo'])} rotulo="Saindo" href="#/retencao" />
          <${Numero} valor=${fmt.n(pc['Convite pendente'])} rotulo="Convites pendentes" />
          <${Numero} valor=${fmt.n(pc['Contrato venceu'])} rotulo="Contratos vencidos (histórico)" />
          <${Numero} valor=${fmt.n(pc['Saiu (desvinculou)'])} rotulo="Saíram (histórico)" />
        </div>
      </div>`}`;
}

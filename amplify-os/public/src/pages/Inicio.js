// Início: hoje, um período escolhido (dias, mês ou datas) com métrica e tipo de gráfico, o funil e o Partner Center.
// Clicar num dia do gráfico (ou da tabela) abre tudo sobre aquele dia.
import { html, useState } from '../../vendor/preact-htm.js';
import { Titulo, Numero, Estado, Selo, Abas, Icone, useDados, fmt } from '../ui.js';
import { piorEstado } from './Maquina.js';

const hojeSP = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const somaDias = (dia, n) => { const d = new Date(dia + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fimDoMes = (mes) => { const [a, m] = mes.split('-').map(Number); return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10); };
const METRICAS = [['contatos', 'Contatos'], ['convites', 'Chegaram ao convite'], ['agenciados', 'Agenciamentos'], ['cadastros', 'Cadastros']];
const abrirDia = (dia) => { location.hash = '#/dia/' + dia; };

function periodoDe(preset, mes, de, ate) {
  const hoje = hojeSP();
  if (preset === '7') return [somaDias(hoje, -6), hoje];
  if (preset === '30') return [somaDias(hoje, -29), hoje];
  if (preset === '90') return [somaDias(hoje, -89), hoje];
  if (preset === 'mes') return [mes + '-01', fimDoMes(mes) > hoje ? hoje : fimDoMes(mes)];
  return [de || somaDias(hoje, -29), ate || hoje];
}

function Grafico({ dias, metrica, tipo }) {
  const serie = [...dias].sort((a, b) => (a.dia < b.dia ? -1 : 1));
  if (!serie.length) return html`<div class="vazio">Sem dados nesse período.</div>`;
  if (tipo === 'tabela') {
    return html`<div class="planilha" style="max-height:340px"><table>
      <thead><tr><th>Dia</th>${METRICAS.map(([, n]) => html`<th>${n}</th>`)}</tr></thead>
      <tbody>${[...serie].reverse().map((d) => html`<tr style="cursor:pointer" onClick=${() => abrirDia(d.dia)}>
        <td><b>${fmt.data(d.dia)}</b></td>${METRICAS.map(([k]) => html`<td class="num">${fmt.n(d[k])}</td>`)}</tr>`)}</tbody>
    </table></div>`;
  }
  const W = 900, H = 220, base = 190, topo = 18;
  const max = Math.max(1, ...serie.map((d) => d[metrica]));
  const passo = W / serie.length;
  const y = (v) => base - ((base - topo) * v) / max;
  const rotular = serie.length <= 31;
  const pontos = serie.map((d, i) => [i * passo + passo / 2, y(d[metrica])]);
  return html`<svg class="grafico" viewBox=${`0 0 ${W} ${H}`} preserveAspectRatio="none">
    ${tipo === 'linha' ? html`
      <polyline points=${pontos.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--brand)" stroke-width="2.5" />
      ${serie.map((d, i) => html`<circle class="ponto-dia" cx=${pontos[i][0]} cy=${pontos[i][1]} r="5" fill="var(--brand)" onClick=${() => abrirDia(d.dia)}>
        <title>${fmt.data(d.dia)}: ${fmt.n(d[metrica])}</title></circle>`)}`
    : serie.map((d, i) => html`<rect class="barra-dia" x=${i * passo + passo * 0.15} width=${passo * 0.7} y=${y(d[metrica])} height=${Math.max(1, base - y(d[metrica]))} rx="3" onClick=${() => abrirDia(d.dia)}>
        <title>${fmt.data(d.dia)}: ${fmt.n(d[metrica])} — clique para ver o dia</title></rect>`)}
    ${serie.map((d, i) => (rotular || i % Math.ceil(serie.length / 20) === 0) ? html`
      <text x=${i * passo + passo / 2} y=${H - 6} text-anchor="middle">${fmt.dia(d.dia)}</text>
      ${rotular && tipo !== 'linha' ? html`<text x=${i * passo + passo / 2} y=${y(d[metrica]) - 4} text-anchor="middle">${d[metrica]}</text>` : null}` : null)}
  </svg>`;
}

export function InicioPage({ saude }) {
  const [preset, setPreset] = useState('30');
  const [mes, setMes] = useState(hojeSP().slice(0, 7));
  const [de, setDe] = useState(somaDias(hojeSP(), -29));
  const [ate, setAte] = useState(hojeSP());
  const [metrica, setMetrica] = useState('contatos');
  const [tipo, setTipo] = useState('barras');
  const [ini, fim] = periodoDe(preset, mes, de, ate);

  const geral = useDados('/api/inicio', 300);
  const periodo = useDados(`/api/periodo?de=${ini}&ate=${fim}`, 300);
  const g = geral.dados, p = periodo.dados;
  const hoje = g?.dias.find((x) => x.dia === hojeSP()) || { contatos: 0, convites: 0, agenciados: 0, cadastros: 0 };
  const ontem = g?.dias.find((x) => x.dia < hojeSP());
  const tot = (p?.dias || []).reduce((s, d) => { for (const [k] of METRICAS) s[k] += d[k]; return s; }, { contatos: 0, convites: 0, agenciados: 0, cadastros: 0 });
  const conv = tot.contatos ? Math.round((tot.agenciados / tot.contatos) * 1000) / 10 : 0;
  const maxFunil = Math.max(1, ...(g?.funil || []).map((f) => f.total));
  const pc = Object.fromEntries((g?.parcerias || []).map((x) => [x.estado, x.parcerias]));
  const maquina = piorEstado(saude.dados);

  return html`
    <${Titulo} titulo="Início" sub="Hoje, o período que você escolher e a base de agenciados. Clique num dia para ver tudo dele." />
    <${Estado} ...${geral} />
    ${g && html`
      <div class="grade">
        <${Numero} cor="azul" icone="conversa" valor=${fmt.n(hoje.contatos)} rotulo="Contatos hoje" extra=${ontem ? 'Ontem: ' + fmt.n(ontem.contatos) : ''} href=${'#/dia/' + hojeSP()} />
        <${Numero} cor="roxo" icone="convite" valor=${fmt.n(hoje.convites)} rotulo="Chegaram ao convite hoje" extra=${ontem ? 'Ontem: ' + fmt.n(ontem.convites) : ''} href=${'#/dia/' + hojeSP()} />
        <${Numero} cor="rosa" icone="trofeu" valor=${fmt.n(hoje.agenciados)} rotulo="Agenciamentos hoje" extra=${ontem ? 'Ontem: ' + fmt.n(ontem.agenciados) : ''} href=${'#/dia/' + hojeSP()} />
        <${Numero} cor="verde" icone="check" valor=${fmt.n(hoje.cadastros)} rotulo="Cadastros hoje" extra=${ontem ? 'Ontem: ' + fmt.n(ontem.cadastros) : ''} href=${'#/dia/' + hojeSP()} />
        <a class="cartao numero link" href="#/aovivo">
          <div class="valor" style="font-size:20px;padding:6px 0"><span class="aovivo-status" style="margin:0"><span class="pulso"></span>Ao vivo</span></div>
          <div class="rotulo">Quem está sendo atendido agora</div>
        </a>
        <a class="cartao numero link" href="#/maquina">
          <div class="valor" style="font-size:20px;padding:6px 0">${maquina ? html`<${Selo} estado=${maquina} texto=${maquina === 'ok' ? 'Tudo online' : null} />` : '—'}</div>
          <div class="rotulo">Saúde da máquina</div>
        </a>
      </div>`}

    <div class="cartao secao">
      <div class="barra-filtros" style="justify-content:space-between">
        <h2 style="margin:0">Período</h2>
        <div class="periodo">
          <${Abas} valor=${preset} mudar=${setPreset} opcoes=${[['7', '7 dias'], ['30', '30 dias'], ['90', '90 dias'], ['mes', 'Mês'], ['datas', 'Datas']]} />
          ${preset === 'mes' ? html`<input type="month" value=${mes} max=${hojeSP().slice(0, 7)} onChange=${(e) => e.target.value && setMes(e.target.value)} />` : null}
          ${preset === 'datas' ? html`
            <input type="date" value=${de} max=${ate} onChange=${(e) => e.target.value && setDe(e.target.value)} />
            <span>até</span>
            <input type="date" value=${ate} min=${de} max=${hojeSP()} onChange=${(e) => e.target.value && setAte(e.target.value)} />` : null}
        </div>
      </div>
      <div class="grade" style="margin-bottom:14px">
        ${METRICAS.map(([k, n]) => html`
          <button class=${'cartao numero link' + (metrica === k ? ' ativo-metrica' : '')} style="text-align:left" onClick=${() => setMetrica(k)}>
            <div class="valor">${fmt.n(tot[k])}</div><div class="rotulo">${n} no período</div>
          </button>`)}
        <div class="cartao numero"><div class="valor">${conv}%</div><div class="rotulo">Contatos que viraram agenciamento</div></div>
      </div>
      <div class="barra-filtros" style="justify-content:space-between">
        <span class="contagem" style="margin:0">${METRICAS.find(([k]) => k === metrica)[1]} por dia · ${fmt.data(ini)} a ${fmt.data(fim)}</span>
        <${Abas} valor=${tipo} mudar=${setTipo} opcoes=${[['barras', 'Barras'], ['linha', 'Linha'], ['tabela', 'Tabela']]} />
      </div>
      <${Estado} ...${periodo} />
      ${p && html`<${Grafico} dias=${p.dias} metrica=${metrica} tipo=${tipo} />`}
      <p class="dica">Clique num dia para ver quem entrou, as etapas, os agenciamentos e tudo que aconteceu.</p>
    </div>

    ${g && html`
      <div class="duas">
        <div class="cartao secao"><h2><${Icone} nome="diamante" tamanho=${16} /> Agenciados por categoria</h2>
          <div class="piramide">
            ${['Diamond', 'Gold', 'Silver', 'Start', 'Sem GMV'].map((cat, i) => {
              const c = g.categorias.find((x) => x.categoria === cat);
              return c ? html`<div class=${'degrau ' + cat.replace(' ', '')} style=${`width:${46 + i * 13}%`}>
                <span>${cat}</span><span>${fmt.n(c.agenciados)} <small>· ${fmt.rs(c.gmv)}</small></span></div>` : null;
            })}
          </div>
          <p class="dica" style="text-align:center">Start até R$ 5 mil · Silver a partir de R$ 5 mil · Gold R$ 30 mil · Diamond R$ 100 mil (GMV do nível no Partner Center)</p>
        </div>
        <div class="cartao secao"><h2><${Icone} nome="renovar" tamanho=${16} /> No período, por categoria</h2>
          ${p && p.movimento.length ? html`<div class="planilha" style="max-height:300px"><table>
            <thead><tr><th>Categoria</th><th>Entraram</th><th>Saíram</th><th>Renovaram</th><th>Pedidos de renovação</th><th>Pediram para sair</th></tr></thead>
            <tbody>${['Diamond', 'Gold', 'Silver', 'Start', 'Sem GMV'].map((cat) => p.movimento.find((m) => m.categoria === cat)).filter(Boolean).map((m) => html`<tr>
              <td><b class=${'cat ' + m.categoria}>${m.categoria}</b></td><td class="num">${fmt.n(m.entraram)}</td><td class="num">${fmt.n(m.sairam)}</td>
              <td class="num">${fmt.n(m.renovaram)}</td><td class="num">${fmt.n(m.pedidos)}</td><td class="num">${fmt.n(m.pediramSair)}</td></tr>`)}</tbody>
          </table></div>` : html`<div class="vazio">Sem movimento nesse período.</div>`}
          <p class="dica">O movimento por categoria é registrado desde 23/11/2026.</p>
        </div>
      </div>`}

    ${g && html`
      <div class="duas">
        <div class="cartao secao"><h2>Funil do atendimento (todas as conversas)</h2>
          <div class="barras">${g.funil.map((f) => html`
            <div class="barra" title=${`${f.emAtendimento} em atendimento agora`}>
              <span>${f.etapa}</span>
              <div class="trilho"><div class="cheio" style=${`width:${(f.total / maxFunil) * 100}%`}></div></div>
              <span class="n">${fmt.n(f.total)}</span>
            </div>`)}</div>
          <p class="contagem" style="margin-top:10px">Em atendimento agora: ${fmt.n(g.funil.reduce((s, f) => s + f.emAtendimento, 0))} · <a class="voltar" href="#/aovivo">ver ao vivo</a></p>
        </div>
        <div class="cartao secao"><h2>Partner Center</h2>
          <div class="lista-simples">
            <div><span>Agenciados</span><b>${fmt.n(pc['Vinculado'])}</b></div>
            <div><span>Saindo</span><b>${fmt.n(pc['Saindo'])}</b></div>
            <div><span>Convites pendentes</span><b>${fmt.n(pc['Convite pendente'])}</b></div>
            <div><span>Contratos vencidos (histórico)</span><b>${fmt.n(pc['Contrato venceu'])}</b></div>
            <div><span>Saíram (histórico)</span><b>${fmt.n(pc['Saiu (desvinculou)'])}</b></div>
            <div><span>Recusaram o convite</span><b>${fmt.n(pc['Recusou o convite'])}</b></div>
          </div>
        </div>
      </div>`}`;
}

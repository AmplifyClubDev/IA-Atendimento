// Saúde da máquina: pontes do TikTok, Bia, Cadastro e a coleta do Partner Center. Atualiza a cada minuto.
import { html } from '../../vendor/preact-htm.js';
import { Titulo, Selo, Estado, Numero, fmt } from '../ui.js';

const GRAVIDADE = { ok: 0, renovando: 1, atencao: 2, fora: 3, login: 4 };

export function piorEstado(dados) {
  if (!dados) return null;
  const todos = [...(dados.pontes || []), ...(dados.servicos || [])];
  const pior = todos.reduce((p, s) => (GRAVIDADE[s.estado] > GRAVIDADE[p] ? s.estado : p), 'ok');
  return pior === 'ok' ? 'ok' : pior;
}

const Cartao = (s) => html`
  <div class="cartao">
    <div class="nome">${s.nome}<${Selo} estado=${s.estado} /></div>
    <div class="papel">${s.papel}</div>
    <div class="detalhe">${s.detalhe}</div>
  </div>`;

export function MaquinaPage({ saude }) {
  const d = saude.dados;
  const pior = piorEstado(d);
  return html`
    <${Titulo} titulo="Saúde da máquina" sub="Pontes do TikTok, Bia, Cadastro e coleta do Partner Center. Atualiza sozinho a cada minuto." />
    <${Estado} ...${saude} />
    ${d && html`
      ${pior === 'login' ? html`<div class="cartao" style="border-color:var(--danger);margin-bottom:16px">
        <b>Uma ponte precisa de login.</b> O aviso com o botão para entrar já foi para o e-mail e o Telegram.</div>` : null}
      <div class="secao"><h2>Pontes do TikTok</h2><div class="maquina">${d.pontes.map(Cartao)}</div></div>
      <div class="secao"><h2>Serviços</h2><div class="maquina">${d.servicos.map(Cartao)}</div></div>
      <div class="secao"><h2>Conferência com o Partner Center</h2>
        <div class="grade">
          <${Numero} valor=${fmt.n(d.conferencia?.bancoVinculados)} rotulo="Vinculados no banco" extra=${'TikTok: ' + fmt.n(d.conferencia?.tiktokVinculados)} />
          <${Numero} valor=${fmt.n(d.conferencia?.diferenca)} rotulo="Diferença" extra="O TikTok conta ~5 que não lista" />
          <${Numero} valor=${fmt.n(d.conferencia?.saindo)} rotulo="Saindo (desvinculação)" />
          <${Numero} valor=${fmt.n(d.conferencia?.pendentes)} rotulo="Convites pendentes" />
          <${Numero} valor=${d.ultimaMensagemMin == null ? '—' : d.ultimaMensagemMin + ' min'} rotulo="Última mensagem no atendimento" />
        </div>
      </div>`}`;
}

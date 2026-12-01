// Destaques: caixa de entrada (quem falou por último em cima) + a ficha da pessoa escolhida.
// "Seguir o mais recente" ligado: a ficha troca sozinha para quem mandou mensagem por último.
import { html, useState, useEffect } from '../../vendor/preact-htm.js';
import { Avatar, Etiqueta, Icone, Estado, useDados, fmt } from '../ui.js';

const ETAPAS = ['Conhecer', 'Qualificação', 'Formulário', 'Validação', 'Convite', 'Cadastro confirmado'];
const minutos = (iso) => (iso ? Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000)) : null);
export function ha(iso) {
  const m = minutos(iso);
  if (m == null) return '—';
  if (m < 1) return 'há poucos segundos';
  if (m < 60) return `há ${m} min`;
  if (m < 1440) return `há ${Math.floor(m / 60)} h`;
  return `há ${Math.floor(m / 1440)} d`;
}
const arroba = (t) => (t ? '@' + String(t).replace(/^@/, '') : '');
const soNumeros = (v) => String(v || '').replace(/\D/g, '');

function Ficha({ pessoa }) {
  const estado = useDados('/api/pessoa?id=' + pessoa.pessoa_id, 30);
  const d = estado.dados;
  const f = d?.ficha || {};
  const nomeReal = pessoa.nome || f.nome || null;
  const nome = nomeReal || 'Ainda sem nome';
  const etapa = pessoa.etapa || f.etapa;
  const idx = ETAPAS.indexOf(etapa);
  const atual = d?.atendimentos?.[0];
  return html`
    <div class="ficha-grande">
      <div class="ficha-capa">
        <${Avatar} nome=${nomeReal} foto=${pessoa.foto} tamanho=${72} />
        <div style="min-width:0">
          <h2>${nome}</h2>
          <div class="etiquetas"><${Etiqueta} texto=${etapa} /><${Etiqueta} texto=${pessoa.origem || f.origem} />
            ${f.categoria ? html`<${Etiqueta} texto=${f.categoria} />` : null}<${Etiqueta} texto="WhatsApp" cor="verde" /></div>
          <div class="contato">
            ${pessoa.whatsapp ? html`<a href=${'https://wa.me/' + soNumeros(pessoa.whatsapp)} target="_blank" rel="noopener noreferrer"><${Icone} nome="telefone" tamanho=${14} />${pessoa.whatsapp}</a>` : null}
            ${pessoa.tiktok || f.tiktok ? html`<a href=${'https://www.tiktok.com/' + arroba(pessoa.tiktok || f.tiktok)} target="_blank" rel="noopener noreferrer">${arroba(pessoa.tiktok || f.tiktok)}</a>` : null}
            ${f.email ? html`<span>${f.email}</span>` : null}
          </div>
        </div>
      </div>
      <div style="padding:16px 22px 0">
        <h3 style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--faint);margin:0 0 6px">Jornada</h3>
        <div class="etapas-trilho">${ETAPAS.map((e, i) => html`<span title=${e} class=${i < idx ? 'feita' : i === idx ? 'atual' : ''}></span>`)}</div>
        <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--faint)">${ETAPAS.map((e) => html`<span>${e}</span>`)}</div>
      </div>
      <${Estado} ...${estado} />
      <div class="ficha-corpo">
        <div>
          <h3>Atendimento agora</h3>
          <div class="lista-simples">
            <div><span>Próximo passo</span><b style="text-align:right">${pessoa.proximo_passo || atual?.proximo_passo || '—'}</b></div>
            <div><span>Última mensagem</span><b>${ha(pessoa.ultima_mensagem_em)}</b></div>
            <div><span>Mensagens</span><b>${fmt.n(pessoa.mensagens)}</b></div>
            <div><span>Começou</span><b>${fmt.dataHora(pessoa.inicio_em)}</b></div>
            <div><span>Prazo</span><b>${fmt.dataHora(pessoa.prazo_em || atual?.prazo_em)}</b></div>
            <div><span>Primeiro contato</span><b>${fmt.data(f.primeiro_contato)}</b></div>
            <div><span>Cadastro</span><b>${f.cadastro || '—'}</b></div>
            <div><span>Agenciamento</span><b>${f.agenciamento || '—'}</b></div>
          </div>
          ${atual?.resumo || pessoa.resumo ? html`<h3 style="margin-top:16px">Resumo da conversa</h3><p style="margin:0;font-size:13px;color:var(--muted)">${pessoa.resumo || atual.resumo}</p>` : null}
          ${d?.atendimentos?.length > 1 ? html`<p class="contagem" style="margin-top:12px">${d.atendimentos.length} atendimentos no histórico</p>` : null}
        </div>
        <div>
          <h3>Linha do tempo</h3>
          <div class="linha-tempo">
            ${(d?.eventos || []).map((e) => html`<div><b>${e.evento}</b>${e.etapa ? ' · ' + e.etapa : ''}<small>${fmt.dataHora(e.data)} · ${ha(e.data)}</small></div>`)}
            ${d && !d.eventos.length ? html`<div>Nada registrado ainda.</div>` : null}
          </div>
        </div>
      </div>
    </div>`;
}

export function Destaques({ lista, mudaram, chave }) {
  const [seguir, setSeguir] = useState(true);
  const [escolhido, setEscolhido] = useState(null);
  const ordenada = [...lista].sort((a, b) => (Date.parse(b.ultima_mensagem_em || 0) - Date.parse(a.ultima_mensagem_em || 0)));
  const alvo = seguir ? ordenada[0] : ordenada.find((l) => l.pessoa_id === escolhido) || ordenada[0];
  useEffect(() => { if (seguir && ordenada[0]) setEscolhido(ordenada[0].pessoa_id); }, [seguir, ordenada[0]?.pessoa_id]);
  return html`
    <div class="destaques">
      <div class="caixa">
        <div class="caixa-topo"><span>Conversas (${ordenada.length})</span>
          <button class=${'aba' + (seguir ? ' ativa' : '')} onClick=${() => setSeguir(!seguir)} title="A ficha troca sozinha para quem falou por último">
            ${seguir ? 'Seguindo o mais recente' : 'Seguir o mais recente'}</button>
        </div>
        <div class="caixa-lista">
          ${ordenada.map((l) => html`
            <div key=${chave(l)} class=${'conversa' + (alvo && l.pessoa_id === alvo.pessoa_id ? ' selecionada' : '') + (mudaram.has(chave(l)) ? ' mudou' : '')}
              onClick=${() => { setSeguir(false); setEscolhido(l.pessoa_id); }}>
              <${Avatar} nome=${l.nome} foto=${l.foto} />
              <div class="meio">
                <b>${l.nome || 'Ainda sem nome'}</b>
                <div class="etiquetas" style="margin:3px 0"><${Etiqueta} texto=${l.etapa} /><${Etiqueta} texto=${l.origem} /></div>
                <span style="font-size:12px;color:var(--faint)">${[arroba(l.tiktok), l.whatsapp].filter(Boolean).join(' · ')}</span>
              </div>
              <div class="lado">
                <span style="color:var(--brand);font-weight:600">${l.etapa === 'Cadastro confirmado' ? 'Concluindo' : 'Atendimento'}</span>
                <span style="color:var(--muted)">${ha(l.ultima_mensagem_em)}</span>
                ${mudaram.has(chave(l)) ? html`<span class="bolinha">novo</span>` : (minutos(l.ultima_mensagem_em) ?? 99) <= 5 ? html`<span class="bolinha" style="background:var(--ok)">${l.mensagens}</span>` : null}
              </div>
            </div>`)}
          ${ordenada.length ? null : html`<div class="vazio">Ninguém nesse filtro agora.</div>`}
        </div>
      </div>
      ${alvo ? html`<${Ficha} key=${alvo.pessoa_id} pessoa=${alvo} />` : html`<div class="cartao vazio">Escolha uma conversa.</div>`}
    </div>`;
}

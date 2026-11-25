// Contas do Amplify OS feitas no servidor (o navegador só recebe o resultado).
// Funções puras: recebem linhas do banco e devolvem números prontos para a tela.

export const ETAPAS = ['Conhecer', 'Qualificação', 'Formulário', 'Validação', 'Convite', 'Cadastro confirmado'];
export const CATEGORIAS = ['Start', 'Silver', 'Gold', 'Diamond'];

export function contarPor(linhas, campo) {
  const contagem = {};
  for (const l of linhas) {
    const chave = l[campo] ?? 'Sem informação';
    contagem[chave] = (contagem[chave] || 0) + 1;
  }
  return contagem;
}

// origens_por_dia (dia, origem, novos_contatos, chegaram_ao_convite, agenciados, cadastros) -> 1 linha por dia.
export function porDia(linhas) {
  const dias = new Map();
  for (const l of linhas) {
    const d = dias.get(l.dia) || { dia: l.dia, contatos: 0, convites: 0, agenciados: 0, cadastros: 0, origens: {} };
    d.contatos += Number(l.novos_contatos) || 0;
    d.convites += Number(l.chegaram_ao_convite) || 0;
    d.agenciados += Number(l.agenciados) || 0;
    d.cadastros += Number(l.cadastros) || 0;
    d.origens[l.origem || 'Não informado'] = (d.origens[l.origem || 'Não informado'] || 0) + (Number(l.novos_contatos) || 0);
    dias.set(l.dia, d);
  }
  return [...dias.values()].sort((a, b) => (a.dia < b.dia ? 1 : -1));
}

// Funil: quantas pessoas estão em cada etapa agora (em ordem) e quantas em atendimento.
export function funil(atendimentos) {
  const ativos = atendimentos.filter((a) => a.situacao === 'Em atendimento');
  const total = contarPor(atendimentos, 'etapa');
  const emAtendimento = contarPor(ativos, 'etapa');
  return ETAPAS.map((etapa) => ({ etapa, total: total[etapa] || 0, emAtendimento: emAtendimento[etapa] || 0 }));
}

// Renovação: resumo para os cartões da Retenção.
export function resumoRenovacao(linhas) {
  const ativos = linhas.filter((l) => l.situacao === 'Ativo');
  const ate = (dias) => ativos.filter((l) => l.dias_para_vencer != null && l.dias_para_vencer <= dias).length;
  const porSituacao = contarPor(linhas.filter((l) => l.renovacao !== 'Sem pedido'), 'renovacao');
  return {
    vencem7: ate(7),
    vencem30: ate(30),
    aguardandoAceite: porSituacao['Aguardando aceite'] || 0,
    aceitas: porSituacao['Aceita'] || 0,
    naoAceitas: porSituacao['Não aceita'] || 0,
    // Vence em até 7 dias e ainda não recebeu pedido de renovação.
    faltaReceber: ativos.filter((l) => l.dias_para_vencer != null && l.dias_para_vencer <= 7 && l.renovacao === 'Sem pedido').length,
  };
}

// Agenciados: por categoria, com GMV somado.
export function porCategoria(agenciados) {
  const saida = CATEGORIAS.map((categoria) => ({ categoria, agenciados: 0, gmv: 0 }));
  const semGmv = { categoria: 'Sem GMV', agenciados: 0, gmv: 0 };
  for (const a of agenciados) {
    const alvo = saida.find((c) => c.categoria === a.categoria) || semGmv;
    alvo.agenciados += 1;
    alvo.gmv += Number(a.gmv_nivel) || 0;
  }
  return [...saida, semGmv].filter((c) => c.agenciados > 0);
}

// Saúde: junta o /health público das pontes e o /ready da Bia em um formato só.
export function estadoPonte(nome, papel, resposta) {
  if (!resposta) return { nome, papel, estado: 'fora', detalhe: 'Não respondeu' };
  if (resposta.precisa_login === true) return { nome, papel, estado: 'login', detalhe: 'O TikTok pediu login (e-mail e senha)' };
  if (resposta.mode === 'bridge') return { nome, papel, estado: 'ok', detalhe: 'Online e logada' };
  if (resposta.mode === 'login') return { nome, papel, estado: 'renovando', detalhe: 'Tentando voltar sozinha' };
  return { nome, papel, estado: 'atencao', detalhe: `Modo: ${resposta.mode || 'desconhecido'}` };
}

export function estadoBia(resposta) {
  if (!resposta) return { nome: 'Bia', papel: 'Atendimento no WhatsApp', estado: 'fora', detalhe: 'Não respondeu' };
  if (resposta.ready === true) return { nome: 'Bia', papel: 'Atendimento no WhatsApp', estado: 'ok', detalhe: 'Pronta' };
  const parada = Object.entries(resposta.tiktok?.sessions?.functions || {}).filter(([, f]) => f && f.ready === false).map(([k]) => k);
  const nomes = { invites: 'convites', precheck: 'pré-validação', agency: 'agenciamento' };
  return { nome: 'Bia', papel: 'Atendimento no WhatsApp', estado: 'atencao',
    detalhe: parada.length ? 'Atendendo; parado: ' + parada.map((k) => nomes[k] || k).join(', ') : 'Atendendo, com pendência' };
}

export function minutosDesde(iso, agora = Date.now()) {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.round((agora - t) / 60000) : null;
}

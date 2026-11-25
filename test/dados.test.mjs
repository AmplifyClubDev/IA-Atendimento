import { test } from 'node:test';
import assert from 'node:assert/strict';
import { porDia, funil, resumoRenovacao, porCategoria, estadoPonte, estadoBia, minutosDesde } from '../lib/dados.mjs';

test('porDia soma as origens de cada dia e ordena do mais recente', () => {
  const dias = porDia([
    { dia: '2026-11-24', origem: 'Anúncio', novos_contatos: 86, chegaram_ao_convite: 14, agenciados: 8, cadastros: 6 },
    { dia: '2026-11-24', origem: null, novos_contatos: 44, chegaram_ao_convite: 11, agenciados: 6, cadastros: 5 },
    { dia: '2026-11-25', origem: 'Anúncio', novos_contatos: 23, chegaram_ao_convite: 4, agenciados: 1, cadastros: 1 },
  ]);
  assert.equal(dias[0].dia, '2026-11-25');
  assert.deepEqual({ ...dias[1], origens: undefined }, { dia: '2026-11-24', contatos: 130, convites: 25, agenciados: 14, cadastros: 11, origens: undefined });
  assert.equal(dias[1].origens['Não informado'], 44);
});

test('funil segue a ordem das etapas e separa quem está em atendimento', () => {
  const f = funil([{ etapa: 'Convite', situacao: 'Em atendimento' }, { etapa: 'Convite', situacao: 'Encerrado' }, { etapa: 'Conhecer', situacao: 'Encerrado' }]);
  assert.deepEqual(f.map((x) => x.etapa).slice(0, 2), ['Conhecer', 'Qualificação']);
  assert.deepEqual(f.find((x) => x.etapa === 'Convite'), { etapa: 'Convite', total: 2, emAtendimento: 1 });
});

test('resumoRenovacao conta quem vence sem pedido', () => {
  const r = resumoRenovacao([
    { situacao: 'Ativo', dias_para_vencer: 3, renovacao: 'Sem pedido' },
    { situacao: 'Ativo', dias_para_vencer: 5, renovacao: 'Aguardando aceite' },
    { situacao: 'Ativo', dias_para_vencer: 20, renovacao: 'Sem pedido' },
    { situacao: 'Ativo', dias_para_vencer: 360, renovacao: 'Aceita' },
    { situacao: 'Saindo', dias_para_vencer: 2, renovacao: 'Sem pedido' },
  ]);
  assert.deepEqual(r, { vencem7: 2, vencem30: 3, aguardandoAceite: 1, aceitas: 1, naoAceitas: 0, faltaReceber: 1 });
});

test('porCategoria soma GMV e põe quem não tem GMV no fim', () => {
  const c = porCategoria([{ categoria: 'Gold', gmv_nivel: 40000 }, { categoria: 'Gold', gmv_nivel: '35000.5' }, { categoria: null, gmv_nivel: null }]);
  assert.deepEqual(c, [{ categoria: 'Gold', agenciados: 2, gmv: 75000.5 }, { categoria: 'Sem GMV', agenciados: 1, gmv: 0 }]);
});

test('estado das pontes e da Bia', () => {
  assert.equal(estadoPonte('A', 'p', null).estado, 'fora');
  assert.equal(estadoPonte('A', 'p', { mode: 'bridge', precisa_login: false }).estado, 'ok');
  assert.equal(estadoPonte('A', 'p', { mode: 'login', precisa_login: false }).estado, 'renovando');
  assert.equal(estadoPonte('A', 'p', { mode: 'login', precisa_login: true }).estado, 'login');
  assert.equal(estadoBia({ ready: true }).estado, 'ok');
  assert.equal(estadoBia({ ready: false }).estado, 'atencao');
  assert.equal(minutosDesde('2026-11-25T12:00:00Z', Date.parse('2026-11-25T12:30:00Z')), 30);
  assert.equal(minutosDesde('x'), null);
});

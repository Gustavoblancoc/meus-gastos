import test from 'node:test';
import assert from 'node:assert/strict';
import { brl, parseBRL, dataOk, mesOk, mesShift, mesDe, esc, limpaGasto, limpaDados, celulaCSV, gerarCSV, MAX_CENT } from '../js/nucleo.js';

const valido = { id: 'g1', tipo: 'gasto', valor: 1250, forma: 'debito', data: '2026-12-05', desc: 'Almoço', cat: 'Alimentação', criado: 1 };

test('formata dinheiro em reais', () => {
  assert.equal(brl(0), 'R$ 0,00');
  assert.equal(brl(5), 'R$ 0,05');
  assert.equal(brl(123456789), 'R$ 1.234.567,89');
  assert.equal(brl(-1500), '-R$ 15,00');
});

test('entende valores colados em vários formatos', () => {
  assert.equal(parseBRL('R$ 1.234,56'), 123456);
  assert.equal(parseBRL('12,5'), 1250);
  assert.equal(parseBRL('12.50'), 1250);
  assert.equal(parseBRL('1.000'), 100000);
  assert.equal(parseBRL('-50'), 0, 'nunca negativo');
  assert.equal(parseBRL('abc'), 0);
  assert.equal(parseBRL('9'.repeat(30)), MAX_CENT, 'nunca passa do teto');
});

test('valida datas e meses de verdade', () => {
  assert.ok(dataOk('2026-02-28'));
  assert.ok(!dataOk('2026-02-30'), '30 de fevereiro não existe');
  assert.ok(!dataOk('1999-12-31'));
  assert.ok(!dataOk('2026-1-5'));
  assert.ok(mesOk('2026-12'));
  assert.ok(!mesOk('2026-13'));
  assert.equal(mesShift('2026-12', 1), '2027-01');
  assert.equal(mesShift('2026-01', -1), '2025-12');
});

test('gasto no crédito conta no mês da fatura', () => {
  assert.equal(mesDe({ data: '2026-11-20', fatura: '2026-12' }), '2026-12');
  assert.equal(mesDe({ data: '2026-11-20' }), '2026-11');
});

test('escapa HTML para impedir código malicioso (XSS)', () => {
  assert.equal(esc('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(esc(`"'&`), '&quot;&#39;&amp;');
});

test('recusa lançamentos malformados ou adulterados', () => {
  assert.ok(limpaGasto(valido));
  assert.equal(limpaGasto({ ...valido, id: '"><script>' }), null, 'id com HTML');
  assert.equal(limpaGasto({ ...valido, valor: -10 }), null, 'valor negativo');
  assert.equal(limpaGasto({ ...valido, valor: 'muito' }), null);
  assert.equal(limpaGasto({ ...valido, forma: 'pix' }), null, 'forma desconhecida');
  assert.equal(limpaGasto({ ...valido, forma: '__proto__' }), null, 'tentativa de poluir o objeto');
  assert.equal(limpaGasto({ ...valido, data: '2026-02-31' }), null);
  assert.equal(limpaGasto({ ...valido, cat: 'Inventada' }).cat, 'Outros');
  assert.equal(limpaGasto({ ...valido, desc: 'x'.repeat(500) }).desc.length, 80);
  assert.equal(limpaGasto({ ...valido, fatura: '2026-12' }).fatura, undefined, 'fatura só vale no crédito');
  assert.equal(limpaGasto({ ...valido, forma: 'credito', fatura: '2027-01' }).fatura, '2027-01');
  assert.equal(limpaGasto({ ...valido, forma: 'credito', fatura: '2026-11' }).fatura, undefined, 'fatura antes da compra não existe');
});

test('backup: ignora lixo, duplicados e campos estranhos', () => {
  const r = limpaDados({
    gastos: [valido, valido, { ...valido, id: 'g2', valor: 0 }, null, 'texto', { ...valido, id: 'g3' }],
    limites: { vr: '50000', va: -1 },
    notas: { '2026-12': 'ok', 'hack': 'x', '2026-11': 123 },
    extra: { perigoso: true },
  });
  assert.deepEqual(r.gastos.map((g) => g.id), ['g1', 'g3']);
  assert.deepEqual(r.limites, { vr: 50000, va: 0 });
  assert.deepEqual(r.notas, { '2026-12': 'ok' });
  assert.deepEqual(Object.keys(r), ['gastos', 'limites', 'notas']);
  assert.deepEqual(limpaDados('qualquer coisa').gastos, []);
});

test('CSV bloqueia fórmulas ao abrir no Excel (CSV injection)', () => {
  assert.equal(celulaCSV('=HYPERLINK("http://mal.com")'), `"'=HYPERLINK(""http://mal.com"")"`);
  assert.equal(celulaCSV('+55 11'), "'+55 11");
  assert.equal(celulaCSV('a;b'), '"a;b"');
  const csv = gerarCSV([valido]);
  assert.ok(csv.startsWith('﻿Data;Descrição'));
  assert.ok(csv.includes('05/12/2026;Almoço;Alimentação;Débito;;12,50'));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataBRT, metaConcluida, segundosRestantes, percentualMeta, receitaMensal } from '../lib/meta.js';

test('dia de produção usa UTC-04:00', () => {
  // 2026-12-18 03:30 UTC ainda é 17/12 em Campo Grande (UTC-4)
  assert.equal(dataBRT(Date.UTC(2026, 11, 18, 3, 30)), '2026-12-17');
  assert.equal(dataBRT(Date.UTC(2026, 11, 18, 12, 0)), '2026-12-18');
});

test('meta de 7200 s', () => {
  assert.equal(metaConcluida(7199), false);
  assert.equal(metaConcluida(7200), true);
  assert.equal(segundosRestantes(7300), 0);
  assert.equal(segundosRestantes(3600), 3600);
  assert.equal(percentualMeta(3600), 50);
  assert.equal(percentualMeta(99999), 100);
});

test('receita soma apenas registros reais do mês', () => {
  const regs = [
    { data_ref: '2026-12-02', valor_brl: 50, origem: 'banco_real' },
    { data_ref: '2026-12-10', valor_brl: 30, origem: 'manual' },
    { data_ref: '2026-11-30', valor_brl: 999, origem: 'manual' },
    { data_ref: '2026-12-11', valor_brl: 500, origem: 'simulado' },
  ];
  assert.equal(receitaMensal(regs, '2026-12'), 80);
  assert.equal(receitaMensal([], '2026-12'), 0);
});

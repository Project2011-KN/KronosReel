import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarVozId, interpretarVozId, normalizarVozId, alocarVozLivre, vozValida } from '../lib/voz.js';

test('monta e interpreta assinatura Edge-TTS', () => {
  assert.equal(montarVozId('pt-BR-AntonioNeural', -6, 4), 'pt-BR-AntonioNeural|-6Hz|+4%');
  assert.equal(montarVozId('pt-BR-FranciscaNeural', 2, 0), 'pt-BR-FranciscaNeural|+2Hz|+0%');
  assert.deepEqual(interpretarVozId('pt-BR-AntonioNeural|-12Hz|-3%'), { base: 'pt-BR-AntonioNeural', pitchHz: -12, ratePct: -3 });
});

test('rejeita formatos inválidos', () => {
  assert.equal(vozValida('pt-BR-AntonioNeural|-6|+4%'), false);
  assert.equal(vozValida('en-US-GuyNeural|-6Hz|+4%'), false);
  assert.equal(vozValida(''), false);
  assert.equal(vozValida(null), false);
});

test('normaliza para comparação canônica', () => {
  assert.equal(normalizarVozId('pt-BR-AntonioNeural|-6Hz|4%'), 'pt-BR-AntonioNeural|-6Hz|+4%');
  assert.equal(normalizarVozId('lixo'), null);
});

test('aloca voz livre sem repetir as ocupadas', () => {
  const primeira = alocarVozLivre([]);
  assert.ok(vozValida(primeira));
  const segunda = alocarVozLivre([primeira]);
  assert.notEqual(segunda, primeira);
});

test('mantém a preferida quando está livre e troca quando colide', () => {
  const pref = 'pt-BR-YaraNeural|+8Hz|+2%';
  assert.equal(alocarVozLivre([], pref), pref);
  assert.notEqual(alocarVozLivre([pref], pref), pref);
});

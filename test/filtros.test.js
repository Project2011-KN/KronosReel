import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expressoesMovimento, montarFiltroCena, quebrarLinhas } from '../lib/filtros.js';

test('todos os movimentos de câmera geram expressões', () => {
  for (const m of ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'static_pulse']) {
    const e = expressoesMovimento(m, 100);
    assert.ok(e.z && e.x && e.y, m);
  }
  assert.throws(() => expressoesMovimento('girar', 10));
});

test('filtro de cena gera 9:16 com zoompan e sem legenda quando não há fonte', () => {
  const f = montarFiltroCena({ movimento: 'zoom_in', frames: 150 });
  assert.match(f, /zoompan=z='min\(zoom\+0\.0015,1\.3\)'/);
  assert.match(f, /s=1080x1920/);
  assert.doesNotMatch(f, /drawtext/);
});

test('inclui drawtext quando há fonte e arquivo de texto', () => {
  const f = montarFiltroCena({ movimento: 'pan_left', frames: 80, fonte: '/f.ttf', arquivoTexto: '/t.txt' });
  assert.match(f, /drawtext=fontfile='\/f\.ttf':textfile='\/t\.txt'/);
});

test('quebra legenda em linhas curtas', () => {
  const l = quebrarLinhas('uma legenda bem longa para a tela do celular', 12);
  for (const linha of l.split('\n')) assert.ok(linha.length <= 12 || !linha.includes(' '), linha);
});

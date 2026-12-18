import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extrairJson, validarRoteiro, normalizarRoteiro } from '../lib/roteiro.js';

const base = {
  plataforma: 'tiktok', aspect_ratio: '9:16', titulo: 'Quem bateu na porta?', legenda: 'Uma noite estranha.',
  hashtags: ['#shorts', '#misterio'], duracao_alvo_seg: 60, voz_exclusiva_id: 'pt-BR-AntonioNeural|-6Hz|+4%',
  personagem: { nome: 'Ana', regra_visual: 'adaptar_estilo', descricao_visual_final: 'ruiva, casaco verde' },
  prompt_completo_video: 'noite, tons azuis', cenas: [{
    ordem: 1, duracao_seg: 6, fala: 'Ouvi três batidas.', visual_prompt: 'porta de madeira à noite',
    camera_motion: 'zoom_in', legenda_destaque: 'TRÊS BATIDAS',
  }],
};

test('extrai JSON de texto com cercas de código', () => {
  const obj = extrairJson('```json\n' + JSON.stringify(base) + '\n```');
  assert.equal(obj.titulo, base.titulo);
});

test('falha quando não há JSON', () => {
  assert.throws(() => extrairJson('sem nada aqui'));
});

test('aceita roteiro válido', () => {
  assert.deepEqual(validarRoteiro(base), []);
});

test('aponta erros de plataforma, voz, câmera e título', () => {
  const ruim = { ...base, plataforma: 'rede_fora_do_escopo', voz_exclusiva_id: 'x', titulo: 'a'.repeat(61),
    cenas: [{ ...base.cenas[0], camera_motion: 'girar' }] };
  const erros = validarRoteiro(ruim);
  assert.ok(erros.some((e) => e.includes('plataforma')));
  assert.ok(erros.some((e) => e.includes('voz_exclusiva_id')));
  assert.ok(erros.some((e) => e.includes('titulo')));
  assert.ok(erros.some((e) => e.includes('camera_motion')));
});

test('normaliza campos controlados pelo sistema', () => {
  const n = normalizarRoteiro(base, {
    plataforma: 'youtube_shorts', vozId: 'pt-BR-FranciscaNeural|+2Hz|+0%', regraVisual: 'recriar_100_aparencia', nomePersonagem: 'Ana Real',
  });
  assert.equal(n.plataforma, 'youtube_shorts');
  assert.equal(n.voz_exclusiva_id, 'pt-BR-FranciscaNeural|+2Hz|+0%');
  assert.equal(n.personagem.regra_visual, 'recriar_100_aparencia');
  assert.equal(n.cenas[0].ordem, 1);
});

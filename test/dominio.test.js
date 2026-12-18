import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarCadastro, regraVisualPara, escolherEscala } from '../lib/dominio.js';

const perfis = [
  { id: 'p1', nome: 'Sombrio', plataforma: 'tiktok', estilo_visual: '2D Sombrio', ativo: true },
  { id: 'p2', nome: '3D Blocos', plataforma: 'youtube_shorts', estilo_visual: '3D Estilizado', ativo: true },
  { id: 'p3', nome: 'Pausado', plataforma: 'tiktok', estilo_visual: 'X', ativo: false },
];
const personagens = [{ id: 'c1', nome: 'Ana', estilo_base: '2D Sombrio', voz_id: 'pt-BR-AntonioNeural|-6Hz|+4%' }];

test('cadastro válido não tem erros', () => {
  assert.deepEqual(validarCadastro({ perfis, personagens, escalas: [
    { id: 'e1', personagem_id: 'c1', perfil_id: 'p1', voz_id: 'pt-BR-FranciscaNeural|+2Hz|+0%' },
  ] }), []);
});

test('bloqueia voz repetida entre personagem e escala', () => {
  const erros = validarCadastro({ perfis, personagens, escalas: [
    { id: 'e1', personagem_id: 'c1', perfil_id: 'p1', voz_id: 'pt-BR-AntonioNeural|-6Hz|+4%' },
  ] });
  assert.ok(erros.some((e) => e.includes('voz repetida')));
});

test('bloqueia plataforma fora do escopo', () => {
  const erros = validarCadastro({ perfis: [{ id: 'x', nome: 'n', plataforma: 'rede_fora_do_escopo', estilo_visual: 'e' }], personagens: [], escalas: [] });
  assert.ok(erros.some((e) => e.includes('plataforma')));
});

test('regra visual: mesmo estilo recria aparência; estilo diferente adapta', () => {
  assert.equal(regraVisualPara(personagens[0], perfis[0]), 'recriar_100_aparencia');
  assert.equal(regraVisualPara(personagens[0], perfis[1]), 'adaptar_estilo');
});

test('escolhe a escala ativa menos usada recentemente', () => {
  const c = { perfis, personagens: [...personagens, { id: 'c2', nome: 'Bruno', estilo_base: '3D Estilizado' }], escalas: [
    { id: 'e1', personagem_id: 'c1', perfil_id: 'p1' },
    { id: 'e2', personagem_id: 'c2', perfil_id: 'p2' },
    { id: 'e3', personagem_id: 'c1', perfil_id: 'p3' },
  ] };
  const r = escolherEscala(c, { e1: 1000, e2: 500 });
  assert.equal(r.escala.id, 'e2');
  assert.equal(escolherEscala({ perfis: [], personagens: [], escalas: [] }), null);
});

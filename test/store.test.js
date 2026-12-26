import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { criarStore, sincronizarVozes } from '../lib/store.js';

test('sincroniza vozes sem repetir e persiste no JSON', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kronos-'));
  const store = criarStore(dir);
  const c = {
    perfis: [{ id: 'p', nome: 'n', plataforma: 'tiktok', estilo_visual: 'e', playlist: '', ativo: true }],
    personagens: [
      { id: 'a', nome: 'A', estilo_base: 'e', voz_id: 'pt-BR-AntonioNeural|-6Hz|+4%' },
      { id: 'b', nome: 'B', estilo_base: 'e', voz_id: 'pt-BR-AntonioNeural|-6Hz|4%' },
    ],
    escalas: [{ id: 'e1', personagem_id: 'a', perfil_id: 'p' }],
  };
  assert.equal(sincronizarVozes(c), true);
  const vozes = [...c.personagens.map((p) => p.voz_id), c.escalas[0].voz_id];
  assert.equal(new Set(vozes).size, 3);
  await store.salvarCadastro(c);
  const lido = await store.cadastro();
  assert.equal(lido.personagens[0].voz_id, c.personagens[0].voz_id);
  assert.equal(sincronizarVozes(lido), false);
});

test('controle reinicia quando a data muda e a fila tem limite', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kronos-'));
  const store = criarStore(dir);
  await store.salvarControle({ data_ref: '2026-12-17', segundos_acumulados: 7300, status: 'META_CONCLUIDA' });
  const hoje = await store.controleDoDia('2026-12-18');
  assert.equal(hoje.segundos_acumulados, 0);
  assert.equal(hoje.status, 'em_andamento');
  await store.salvarFila(Array.from({ length: 600 }, (_, i) => ({ id: i })));
  assert.equal((await store.fila()).length, 500);
});

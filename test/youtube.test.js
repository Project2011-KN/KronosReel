import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { montarMetadados, enviarShort } from '../lib/youtube.js';

test('metadados de Short: título limitado, tags sem #, privado por padrão', () => {
  const m = montarMetadados({ titulo: 'x'.repeat(150), descricao: 'd', hashtags: ['#shorts', '#misterio'], privacidade: 'private' });
  assert.equal(m.snippet.title.length, 100);
  assert.deepEqual(m.snippet.tags, ['shorts', 'misterio']);
  assert.equal(m.status.privacyStatus, 'private');
  assert.equal(m.status.selfDeclaredMadeForKids, false);
});

test('upload retomável: inicia, envia bytes à URL devolvida e retorna o id', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-'));
  const arq = path.join(dir, 'v.mp4');
  await fs.writeFile(arq, Buffer.from('conteudo-do-video'));
  const chamadas = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    chamadas.push({ url: String(url), opts });
    if (String(url).includes('uploadType=resumable')) {
      return new Response('', { status: 200, headers: { location: 'https://upload.test/sessao' } });
    }
    return new Response(JSON.stringify({ id: 'abc123' }), { status: 200 });
  };
  try {
    const id = await enviarShort({ accessToken: 'tok', arquivo: arq, titulo: 'T', descricao: 'D', hashtags: ['#shorts'], privacidade: 'private' });
    assert.equal(id, 'abc123');
    assert.equal(chamadas[0].opts.headers.Authorization, 'Bearer tok');
    assert.equal(chamadas[1].url, 'https://upload.test/sessao');
    assert.equal(chamadas[1].opts.method, 'PUT');
  } finally {
    globalThis.fetch = realFetch;
  }
});

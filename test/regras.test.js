// Garante as restrições rígidas do projeto diretamente no código.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const PROIBIDAS = new RegExp(['insta', 'gram|face', 'book|k', 'wai'].join(''), 'i');
const ARQUIVOS_COM_RESTRICAO = ['index.html', 'app.js', 'worker.js', 'schema.sql', 'style.css', 'lib/config.js', 'lib/dominio.js', 'lib/roteiro.js', 'lib/prompts.js', 'lib/filtros.js', 'lib/media.js', 'lib/llm.js', 'lib/supabase.js', 'lib/voz.js', 'lib/meta.js'];

test('nenhuma rede fora do escopo no código', async () => {
  for (const arq of ARQUIVOS_COM_RESTRICAO) {
    const txt = await fs.readFile(arq, 'utf8');
    assert.doesNotMatch(txt, PROIBIDAS, arq);
  }
});

test('o front não contém chaves de API nem nomes de segredos', async () => {
  for (const arq of ['index.html', 'app.js', 'style.css']) {
    const txt = await fs.readFile(arq, 'utf8');
    assert.doesNotMatch(txt, /OPENROUTER|GEMINI_API|SERVICE_KEY|sk-[A-Za-z0-9]{10,}|AIza[0-9A-Za-z_-]{20,}/, arq);
  }
});

test('o front não importa módulos exclusivos do servidor', async () => {
  for (const arq of ['app.js', 'lib/config.js', 'lib/voz.js', 'lib/dominio.js', 'lib/meta.js']) {
    const txt = await fs.readFile(arq, 'utf8');
    assert.doesNotMatch(txt, /from 'node:|process\.env|require\(/, arq);
  }
});

test('o select de plataforma oferece somente TikTok e YouTube Shorts', async () => {
  const html = await fs.readFile('index.html', 'utf8');
  const bloco = html.slice(html.indexOf('name="plataforma"'), html.indexOf('</select>', html.indexOf('name="plataforma"')));
  const valores = [...bloco.matchAll(/value="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(valores, ['tiktok', 'youtube_shorts']);
});

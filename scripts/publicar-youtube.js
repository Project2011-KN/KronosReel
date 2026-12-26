// Publica no YouTube os Shorts produzidos nesta execução (os arquivos existem só aqui em out/).
import fs from 'node:fs/promises';
import path from 'node:path';
import { tokenDeAcesso, enviarShort } from '../lib/youtube.js';
import { lerJson, gravarJson } from '../lib/arquivos.js';

const { YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN } = process.env;
if (!YOUTUBE_CLIENT_ID || !YOUTUBE_CLIENT_SECRET || !YOUTUBE_REFRESH_TOKEN) {
  console.log('YouTube: credenciais ausentes. Publicação automática desligada; vídeos seguem na fila.');
  process.exit(0);
}

const privacidade = process.env.YOUTUBE_PRIVACY || 'private';
const fila = await lerJson('data/fila.json', []);
const pendentes = fila.filter((v) => v.status === 'pronto' && v.plataforma === 'youtube_shorts');
if (pendentes.length === 0) {
  console.log('YouTube: nenhum Short pronto para publicar.');
  process.exit(0);
}

const accessToken = await tokenDeAcesso({
  clientId: YOUTUBE_CLIENT_ID, clientSecret: YOUTUBE_CLIENT_SECRET, refreshToken: YOUTUBE_REFRESH_TOKEN,
});

for (const v of pendentes) {
  const arquivo = path.join('out', v.arquivo);
  try {
    await fs.access(arquivo);
  } catch {
    console.log(`pulado (arquivo não está nesta execução): ${v.arquivo}`);
    continue;
  }
  try {
    const id = await enviarShort({
      accessToken,
      arquivo,
      titulo: v.titulo,
      descricao: `${v.legenda}\n\n${[...v.hashtags, '#shorts'].join(' ')}`,
      hashtags: v.hashtags,
      privacidade,
    });
    Object.assign(v, { status: 'publicado_youtube', youtube_id: id, privacidade, publicado_em: new Date().toISOString() });
    console.log(`publicado (${privacidade}): https://youtu.be/${id}`);
  } catch (err) {
    Object.assign(v, { status: 'erro_youtube', erro: err.message });
    console.error(`falha ao publicar ${v.arquivo}: ${err.message}`);
  }
}
await gravarJson('data/fila.json', fila);

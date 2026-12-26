// YouTube Data API v3: troca do refresh token por access token e upload de Shorts (retomável).
import fs from 'node:fs/promises';

const URL_TOKEN = 'https://oauth2.googleapis.com/token';
const URL_UPLOAD = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status';

export async function tokenDeAcesso({ clientId, clientSecret, refreshToken }) {
  const res = await fetch(URL_TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`Token YouTube HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const dados = await res.json();
  if (!dados.access_token) throw new Error('Resposta de token sem access_token');
  return dados.access_token;
}

export function montarMetadados({ titulo, descricao, hashtags = [], privacidade }) {
  return {
    snippet: {
      title: titulo.slice(0, 100),
      description: descricao.slice(0, 5000),
      tags: hashtags.map((t) => t.replace(/^#/, '')).slice(0, 15),
      categoryId: '22',
    },
    status: { privacyStatus: privacidade, selfDeclaredMadeForKids: false },
  };
}

export async function enviarShort({ accessToken, arquivo, titulo, descricao, hashtags, privacidade = 'private' }) {
  const bytes = await fs.readFile(arquivo);
  const inicio = await fetch(URL_UPLOAD, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(bytes.length),
      'X-Upload-Content-Type': 'video/mp4',
    },
    body: JSON.stringify(montarMetadados({ titulo, descricao, hashtags, privacidade })),
    signal: AbortSignal.timeout(60000),
  });
  if (!inicio.ok) throw new Error(`Início do upload HTTP ${inicio.status}: ${(await inicio.text()).slice(0, 200)}`);
  const destino = inicio.headers.get('location');
  if (!destino) throw new Error('YouTube não devolveu a URL de upload');

  const envio = await fetch(destino, {
    method: 'PUT',
    headers: { 'Content-Type': 'video/mp4' },
    body: bytes,
    signal: AbortSignal.timeout(600000),
  });
  if (!envio.ok) throw new Error(`Envio do vídeo HTTP ${envio.status}: ${(await envio.text()).slice(0, 200)}`);
  const dados = await envio.json();
  if (!dados.id) throw new Error('YouTube não devolveu o id do vídeo');
  return dados.id;
}

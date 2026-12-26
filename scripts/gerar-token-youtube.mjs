// Rode UMA vez no seu computador para autorizar o app na sua conta do YouTube e obter o refresh token.
import http from 'node:http';

const id = process.env.YOUTUBE_CLIENT_ID;
const secret = process.env.YOUTUBE_CLIENT_SECRET;
if (!id || !secret) {
  console.log('Defina YOUTUBE_CLIENT_ID e YOUTUBE_CLIENT_SECRET antes de rodar.');
  process.exit(1);
}
const redirect = 'http://localhost:8787/callback';
const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
  client_id: id,
  redirect_uri: redirect,
  response_type: 'code',
  scope: 'https://www.googleapis.com/auth/youtube.upload',
  access_type: 'offline',
  prompt: 'consent',
});
console.log('1) Abra este link no navegador e autorize com a conta do canal:\n\n' + url + '\n');

const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost:8787');
  if (u.pathname !== '/callback') return res.end();
  const code = u.searchParams.get('code');
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code' }),
  });
  const d = await r.json();
  if (d.refresh_token) {
    console.log('2) Guarde este valor como secret YOUTUBE_REFRESH_TOKEN no GitHub:\n\n' + d.refresh_token);
    res.end('Pronto. Pode fechar esta aba.');
  } else {
    console.log('Erro ao obter o token:', JSON.stringify(d));
    res.end('Erro. Veja o terminal.');
  }
  servidor.close();
});
servidor.listen(8787, () => console.log('Aguardando a autorização...'));

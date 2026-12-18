// Cliente REST mínimo do Supabase (somente no servidor, com service key).
import { exigirEnv } from './env.js';

function caminhoBase() {
  return `${exigirEnv('SUPABASE_URL').replace(/\/+$/, '')}/rest/v1`;
}

async function req(metodo, caminho, { corpo, prefer } = {}) {
  const chave = exigirEnv('SUPABASE_SERVICE_KEY');
  const headers = { apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' };
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(`${caminhoBase()}/${caminho}`, {
    method: metodo,
    headers,
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) {
    const trecho = (await res.text()).slice(0, 300);
    throw new Error(`Supabase ${metodo} ${caminho.split('?')[0]} → HTTP ${res.status}: ${trecho}`);
  }
  if (res.status === 204) return null;
  const txt = await res.text();
  return txt ? JSON.parse(txt) : null;
}

export const sb = {
  listar: (tabela, query = '') => req('GET', `${tabela}?${query}`),
  upsert: (tabela, linhas, onConflict, ignorarDuplicados = false) =>
    req('POST', `${tabela}?on_conflict=${onConflict}`, {
      corpo: linhas,
      prefer: `resolution=${ignorarDuplicados ? 'ignore' : 'merge'}-duplicates,return=minimal`,
    }),
  inserir: (tabela, linha) => req('POST', tabela, { corpo: linha, prefer: 'return=minimal' }),
  atualizar: (tabela, filtro, dados) => req('PATCH', `${tabela}?${filtro}`, { corpo: dados, prefer: 'return=minimal' }),
};

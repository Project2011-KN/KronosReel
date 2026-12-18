// KronosReel worker: 1 vídeo por execução, respeitando a meta diária.
const META_DIARIA_SEG = 7200;
const PLATAFORMAS = ['tiktok', 'youtube_shorts'];
const MODELOS_ROTEIRO = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'deepseek/deepseek-chat:free',
  'google/gemma-3-27b-it:free',
];

const env = (nome) => {
  const v = process.env[nome];
  if (!v) throw new Error(`Variável ausente: ${nome}`);
  return v;
};

const dataUTC = () => new Date().toISOString().slice(0, 10);

async function supa(path, opts = {}) {
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/${path}`, {
    ...opts,
    headers: {
      apikey: env('SUPABASE_SERVICE_KEY'),
      Authorization: `Bearer ${env('SUPABASE_SERVICE_KEY')}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(opts.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function metaAtingida() {
  const linhas = await supa(`controle_diario?data_ref=eq.${dataUTC()}&select=segundos_acumulados,status`);
  return linhas.length > 0 && linhas[0].segundos_acumulados >= META_DIARIA_SEG;
}

async function vozJaUsada(vozId, personagemId) {
  const linhas = await supa(`personagens?voz_id=eq.${encodeURIComponent(vozId)}&select=id`);
  return linhas.some((l) => l.id !== personagemId);
}

async function chamarComRetry(url, body, headers, tentativas = 4) {
  for (let i = 0; i < tentativas; i++) {
    try {
      const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      return await res.json();
    } catch (err) {
      if (i === tentativas - 1) throw err;
      await new Promise((r) => setTimeout(r, 2 ** i * 2000));
    }
  }
}

async function gerarRoteiro(perfil, personagem, semente) {
  const headers = {
    Authorization: `Bearer ${env('OPENROUTER_API_KEY')}`,
    'Content-Type': 'application/json',
  };
  const prompt = `Perfil: ${perfil.nome} (${perfil.plataforma}, ${perfil.estilo_visual}). ` +
    `Personagem: ${personagem.nome}. Semente: ${semente}. ` +
    'Escreva uma história curta com gancho nos primeiros 3 segundos, tensão crescente e clímax.';
  for (const modelo of MODELOS_ROTEIRO) {
    try {
      const r = await chamarComRetry('https://openrouter.ai/api/v1/chat/completions',
        { model: modelo, messages: [{ role: 'user', content: prompt }] }, headers);
      return r.choices[0].message.content;
    } catch (err) {
      console.warn(`Modelo ${modelo} falhou: ${err.message}`);
    }
  }
  throw new Error('Todos os modelos de roteiro falharam');
}

function validarRoteiro(obj) {
  const erros = [];
  if (!PLATAFORMAS.includes(obj.plataforma)) erros.push('plataforma inválida');
  if (obj.aspect_ratio !== '9:16') erros.push('aspect_ratio deve ser 9:16');
  if (typeof obj.titulo !== 'string' || obj.titulo.length > 60) erros.push('titulo inválido');
  if (!/^[^|]+\|[+-]?\d+Hz\|[+-]?\d+%$/.test(obj.voz_exclusiva_id || '')) erros.push('voz_exclusiva_id inválida');
  if (!Array.isArray(obj.cenas) || obj.cenas.length === 0) erros.push('cenas ausentes');
  return erros;
}

async function main() {
  if (await metaAtingida()) {
    console.log('META_CONCLUIDA');
    return;
  }
  const [perfil] = await supa('perfis?order=id.asc&limit=1&select=*');
  const [personagem] = await supa('personagens?order=id.asc&limit=1&select=*');
  if (!perfil || !personagem) {
    console.log('Sem perfil ou personagem cadastrado.');
    return;
  }
  const bruto = await gerarRoteiro(perfil, personagem, `${Date.now()}`);
  const roteiro = JSON.parse(bruto);
  const erros = validarRoteiro(roteiro);
  if (erros.length) throw new Error(`Roteiro inválido: ${erros.join('; ')}`);
  if (await vozJaUsada(roteiro.voz_exclusiva_id, personagem.id)) {
    throw new Error(`Voz já atribuída a outro personagem: ${roteiro.voz_exclusiva_id}`);
  }
  console.log(`Roteiro validado para ${roteiro.titulo}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

// Chamadas às IAs gratuitas (OpenRouter e Gemini) com retry exponencial e fallback de modelos.
import { exigirEnv } from './env.js';

const URL_OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions';
const URL_GEMINI = (modelo) => `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;

class ErroLLM extends Error {
  constructor(mensagem, { retriavel = false, status = null } = {}) {
    super(mensagem);
    this.retriavel = retriavel;
    this.status = status;
  }
}

const ehRetriavel = (err) =>
  err?.retriavel === true || err?.name === 'TimeoutError' || err?.name === 'AbortError' || err instanceof TypeError;

export async function comRetry(fn, { tentativas = 4, base = 10000 } = {}) {
  let ultimo;
  for (let i = 0; i < tentativas; i++) {
    try {
      return await fn();
    } catch (err) {
      ultimo = err;
      if (!ehRetriavel(err) || i === tentativas - 1) break;
      await new Promise((r) => setTimeout(r, base * 2 ** i));
    }
  }
  throw ultimo;
}

export async function chamarOpenRouter({ modelo, sistema, usuario, json = false, timeoutMs = 90000 }) {
  const chave = exigirEnv('OPENROUTER_API_KEY');
  const corpo = {
    model: modelo,
    messages: [
      { role: 'system', content: sistema },
      { role: 'user', content: usuario },
    ],
    temperature: 0.9,
  };
  if (json) corpo.response_format = { type: 'json_object' };
  const res = await fetch(URL_OPENROUTER, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${chave}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://github.com/Project2011-KN/kronosreel',
      'X-Title': 'KronosReel',
    },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new ErroLLM(`OpenRouter ${modelo} HTTP ${res.status}`, { retriavel: res.status === 429 || res.status >= 500, status: res.status });
  }
  const dados = await res.json();
  const texto = dados?.choices?.[0]?.message?.content;
  if (!texto) throw new ErroLLM(`OpenRouter ${modelo} sem conteúdo`, { retriavel: true });
  return texto;
}

export async function chamarGemini({ modelo, prompt, timeoutMs = 90000 }) {
  const chave = exigirEnv('GEMINI_API_KEY');
  const res = await fetch(URL_GEMINI(modelo), {
    method: 'POST',
    headers: { 'x-goog-api-key': chave, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new ErroLLM(`Gemini ${modelo} HTTP ${res.status}`, { retriavel: res.status === 429 || res.status >= 500, status: res.status });
  }
  const dados = await res.json();
  const texto = dados?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
  if (!texto) throw new ErroLLM(`Gemini ${modelo} sem conteúdo`, { retriavel: true });
  return texto;
}

// passos: [{ nome, executar: () => Promise<string> }] — tenta em ordem até um funcionar.
export async function executarCadeia(passos) {
  const falhas = [];
  for (const passo of passos) {
    try {
      const texto = await comRetry(passo.executar);
      return { nome: passo.nome, texto };
    } catch (err) {
      falhas.push(`${passo.nome}: ${err.message}`);
      console.warn(`[fallback] ${passo.nome} falhou — ${err.message}`);
    }
  }
  throw new Error(`Todos os modelos falharam (${falhas.join(' | ')})`);
}

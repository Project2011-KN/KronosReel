// Constantes compartilhadas (sem dependências de Node: usadas também no front).
export const META_DIARIA_SEG = 7200;
export const META_RECEITA_BRL_MES = 200;
export const PLATAFORMAS = Object.freeze(['tiktok', 'youtube_shorts']);
export const MOVIMENTOS = Object.freeze(['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'static_pulse']);
export const REGRAS_VISUAIS = Object.freeze(['adaptar_estilo', 'recriar_100_aparencia']);

// IA 01 — criadora
export const MODELOS_IA1 = Object.freeze([
  'google/gemma-4-26b-a4b-it:free',
  'z-ai/glm-5.3:free',
  'nvidia/nemotron-3.5-lightning:free',
]);
// IA 02 — analista de retenção
export const MODELOS_IA2 = Object.freeze([
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
  'z-ai/glm-5.3:free',
  'google/gemma-4-26b-a4b-it:free',
]);
// IA 03 — diretora (Gemini primeiro; OpenRouter gratuito como reserva)
export const MODELO_IA3_GEMINI = 'gemini-2.5-flash';
export const MODELOS_IA3_FALLBACK = Object.freeze(['google/gemma-4-26b-a4b-it:free']);

export const FUSO_BRT_MS = -4 * 60 * 60 * 1000; // America/Campo_Grande (UTC-04:00, sem horário de verão)
export const FPS = 25;
export const RESOLUCAO = Object.freeze({ largura: 1080, altura: 1920 });

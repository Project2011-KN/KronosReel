// Validação e normalização do JSON final da IA 03.
import { PLATAFORMAS, MOVIMENTOS, REGRAS_VISUAIS } from './config.js';
import { vozValida } from './voz.js';

export function extrairJson(texto) {
  if (typeof texto !== 'string' || !texto.trim()) throw new Error('Resposta vazia');
  const limpo = texto.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const ini = limpo.indexOf('{');
  const fim = limpo.lastIndexOf('}');
  if (ini === -1 || fim === -1) throw new Error('JSON não encontrado na resposta');
  return JSON.parse(limpo.slice(ini, fim + 1));
}

export function validarRoteiro(r) {
  const erros = [];
  if (!r || typeof r !== 'object') return ['roteiro não é um objeto'];
  if (!PLATAFORMAS.includes(r.plataforma)) erros.push('plataforma inválida');
  if (r.aspect_ratio !== '9:16') erros.push('aspect_ratio deve ser 9:16');
  if (typeof r.titulo !== 'string' || !r.titulo.trim() || r.titulo.length > 60) erros.push('titulo deve ter de 1 a 60 caracteres');
  if (typeof r.legenda !== 'string' || !r.legenda.trim()) erros.push('legenda ausente');
  if (!Array.isArray(r.hashtags) || r.hashtags.length > 15 || r.hashtags.some((h) => typeof h !== 'string' || !h.startsWith('#'))) {
    erros.push('hashtags devem ser strings começando com #');
  }
  if (!Number.isInteger(r.duracao_alvo_seg) || r.duracao_alvo_seg < 15 || r.duracao_alvo_seg > 180) {
    erros.push('duracao_alvo_seg deve estar entre 15 e 180');
  }
  if (!vozValida(r.voz_exclusiva_id)) erros.push('voz_exclusiva_id inválida');
  if (!r.personagem || typeof r.personagem.nome !== 'string') erros.push('personagem.nome ausente');
  if (!REGRAS_VISUAIS.includes(r.personagem?.regra_visual)) erros.push('personagem.regra_visual inválida');
  if (typeof r.prompt_completo_video !== 'string' || !r.prompt_completo_video.trim()) erros.push('prompt_completo_video ausente');
  if (!Array.isArray(r.cenas) || r.cenas.length < 1 || r.cenas.length > 20) {
    erros.push('cenas deve ter de 1 a 20 itens');
  } else {
    r.cenas.forEach((c, i) => {
      const n = i + 1;
      if (typeof c?.fala !== 'string' || !c.fala.trim()) erros.push(`cena ${n}: fala vazia`);
      if (typeof c?.visual_prompt !== 'string' || !c.visual_prompt.trim()) erros.push(`cena ${n}: visual_prompt vazio`);
      if (!MOVIMENTOS.includes(c?.camera_motion)) erros.push(`cena ${n}: camera_motion inválido`);
      if (typeof c?.legenda_destaque !== 'string') erros.push(`cena ${n}: legenda_destaque ausente`);
    });
  }
  return erros;
}

// Força os campos que o sistema controla (plataforma, voz, regra visual e formato).
export function normalizarRoteiro(r, { plataforma, vozId, regraVisual, nomePersonagem }) {
  return {
    ...r,
    plataforma,
    aspect_ratio: '9:16',
    titulo: r.titulo.trim().slice(0, 60),
    voz_exclusiva_id: vozId,
    personagem: { ...r.personagem, nome: nomePersonagem, regra_visual: regraVisual },
    cenas: r.cenas.map((c, i) => ({ ...c, ordem: i + 1 })),
  };
}

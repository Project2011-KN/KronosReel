// Regras de negócio puras (usadas pelo worker e pelo front).
import { PLATAFORMAS } from './config.js';
import { normalizarVozId } from './voz.js';

export function validarCadastro(c) {
  const erros = [];
  if (!c || typeof c !== 'object') return ['cadastro inválido'];
  const perfis = new Map();
  const personagens = new Map();

  for (const p of c.perfis ?? []) {
    if (!p.id) erros.push('perfil sem id');
    else if (perfis.has(p.id)) erros.push(`perfil duplicado: ${p.id}`);
    else perfis.set(p.id, p);
    if (!PLATAFORMAS.includes(p.plataforma)) erros.push(`perfil ${p.id}: plataforma não suportada`);
    if (!p.nome || !p.estilo_visual) erros.push(`perfil ${p.id}: nome e estilo_visual são obrigatórios`);
  }
  for (const p of c.personagens ?? []) {
    if (!p.id) erros.push('personagem sem id');
    else if (personagens.has(p.id)) erros.push(`personagem duplicado: ${p.id}`);
    else personagens.set(p.id, p);
    if (!p.nome || !p.estilo_base) erros.push(`personagem ${p.id}: nome e estilo_base são obrigatórios`);
  }

  const vozes = new Map(); // voz canônica -> dono
  const registrarVoz = (voz, dono) => {
    const canon = normalizarVozId(voz);
    if (!canon) return erros.push(`${dono}: voz inválida (${voz})`);
    if (vozes.has(canon)) return erros.push(`voz repetida: ${canon} (${vozes.get(canon)} e ${dono})`);
    vozes.set(canon, dono);
  };
  for (const p of c.personagens ?? []) if (p.voz_id) registrarVoz(p.voz_id, `personagem ${p.id}`);

  const pares = new Set();
  for (const e of c.escalas ?? []) {
    if (!perfis.has(e.perfil_id)) erros.push(`escala ${e.id}: perfil inexistente`);
    if (!personagens.has(e.personagem_id)) erros.push(`escala ${e.id}: personagem inexistente`);
    const par = `${e.personagem_id}|${e.perfil_id}`;
    if (pares.has(par)) erros.push(`escala duplicada: ${par}`);
    pares.add(par);
    if (e.voz_id) registrarVoz(e.voz_id, `escala ${e.id}`);
  }
  return erros;
}

// Mesmo estilo base do personagem e do perfil => recria 100% da aparência.
export function regraVisualPara(personagem, perfil) {
  const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  return norm(personagem.estilo_base) === norm(perfil.estilo_visual)
    ? 'recriar_100_aparencia'
    : 'adaptar_estilo';
}

// Escolhe a escala ativa menos usada recentemente.
export function escolherEscala(c, ultimosUsos = {}) {
  const perfis = new Map((c.perfis ?? []).map((p) => [p.id, p]));
  const personagens = new Map((c.personagens ?? []).map((p) => [p.id, p]));
  const candidatas = (c.escalas ?? [])
    .filter((e) => {
      const p = perfis.get(e.perfil_id);
      return p && p.ativo !== false && personagens.has(e.personagem_id) && PLATAFORMAS.includes(p.plataforma);
    })
    .sort((a, b) => (ultimosUsos[a.id] ?? 0) - (ultimosUsos[b.id] ?? 0) || a.id.localeCompare(b.id));
  if (candidatas.length === 0) return null;
  const escala = candidatas[0];
  return { escala, perfil: perfis.get(escala.perfil_id), personagem: personagens.get(escala.personagem_id) };
}

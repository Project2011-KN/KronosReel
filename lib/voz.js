// Assinatura vocal Edge-TTS: "{voz_base}|{pitch}|{rate}", ex.: pt-BR-AntonioNeural|-6Hz|+4%
export const VOZES_BASE = Object.freeze([
  'pt-BR-AntonioNeural', 'pt-BR-FranciscaNeural', 'pt-BR-ValerioNeural',
  'pt-BR-BrendaNeural', 'pt-BR-DonatoNeural', 'pt-BR-ElzaNeural',
  'pt-BR-GiovannaNeural', 'pt-BR-HumbertoNeural', 'pt-BR-JulioNeural',
  'pt-BR-LeilaNeural', 'pt-BR-LeticiaNeural', 'pt-BR-ManuelaNeural',
  'pt-BR-NicolauNeural', 'pt-BR-YaraNeural',
]);
export const PITCHES_HZ = Object.freeze([-12, -10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12]);
export const RATES_PCT = Object.freeze([-6, -4, -2, 0, 2, 4, 6, 8, 10]);

const REGEX_VOZ = /^(pt-BR-[A-Za-z]+Neural)\|([+-]?\d{1,3})Hz\|([+-]?\d{1,3})%$/;

export const comSinal = (n) => (n >= 0 ? `+${n}` : `${n}`);

export function montarVozId(base, pitchHz, ratePct) {
  return `${base}|${comSinal(pitchHz)}Hz|${comSinal(ratePct)}%`;
}

export function interpretarVozId(id) {
  const m = REGEX_VOZ.exec(typeof id === 'string' ? id.trim() : '');
  if (!m) return null;
  return { base: m[1], pitchHz: Number(m[2]), ratePct: Number(m[3]) };
}

export const vozValida = (id) => interpretarVozId(id) !== null;

// Forma canônica (ex.: "+0" explícito) para comparar vozes sem falsos negativos.
export function normalizarVozId(id) {
  const v = interpretarVozId(id);
  return v ? montarVozId(v.base, v.pitchHz, v.ratePct) : null;
}

// Primeira combinação livre; preferida é usada se estiver livre.
export function alocarVozLivre(ocupadas, preferida = null) {
  const ocup = new Set([...ocupadas].map(normalizarVozId).filter(Boolean));
  const pref = normalizarVozId(preferida);
  if (pref && !ocup.has(pref)) return pref;
  for (const base of VOZES_BASE) {
    for (const p of PITCHES_HZ) {
      for (const r of RATES_PCT) {
        const id = montarVozId(base, p, r);
        if (!ocup.has(id)) return id;
      }
    }
  }
  throw new Error('Nenhuma combinação de voz livre disponível');
}

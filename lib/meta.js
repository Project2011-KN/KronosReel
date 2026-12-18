import { META_DIARIA_SEG, FUSO_BRT_MS } from './config.js';

// Dia de produção em BRT (UTC-04:00).
export function dataBRT(agora = Date.now()) {
  return new Date(agora + FUSO_BRT_MS).toISOString().slice(0, 10);
}

export const metaConcluida = (segundos) => Number(segundos || 0) >= META_DIARIA_SEG;
export const segundosRestantes = (segundos) => Math.max(0, META_DIARIA_SEG - Number(segundos || 0));
export const percentualMeta = (segundos) =>
  Math.min(100, Math.round((Number(segundos || 0) / META_DIARIA_SEG) * 100));

// Soma apenas registros reais (banco ou inserção manual explícita) do mês AAAA-MM.
export function receitaMensal(registros, mes) {
  return registros
    .filter((r) => (r.origem === 'banco_real' || r.origem === 'manual') && String(r.data_ref).startsWith(mes))
    .reduce((soma, r) => soma + Number(r.valor_brl || 0), 0);
}

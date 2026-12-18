// Leitura de segredos: somente no servidor (worker). Nunca importar no front.
export function exigirEnv(nome) {
  const valor = process.env[nome];
  if (!valor || !valor.trim()) throw new Error(`Variável de ambiente ausente: ${nome}`);
  return valor.trim();
}

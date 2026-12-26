// Persistência em arquivos JSON versionados em data/ (sem banco de dados).
import path from 'node:path';
import { lerJson, gravarJson } from './arquivos.js';
import { validarCadastro } from './dominio.js';
import { normalizarVozId, alocarVozLivre } from './voz.js';

export function criarStore(raiz = 'data') {
  const arq = (nome) => path.join(raiz, nome);
  return {
    async cadastro() {
      return lerJson(arq('cadastro.json'), { perfis: [], personagens: [], escalas: [] });
    },
    async salvarCadastro(c) {
      const erros = validarCadastro(c);
      if (erros.length) throw new Error(`Cadastro inválido: ${erros.join('; ')}`);
      await gravarJson(arq('cadastro.json'), c);
    },
    async controleDoDia(hoje) {
      const c = await lerJson(arq('controle.json'), null);
      return c && c.data_ref === hoje ? c : { data_ref: hoje, segundos_acumulados: 0, status: 'em_andamento' };
    },
    async salvarControle(c) {
      await gravarJson(arq('controle.json'), c);
    },
    async fila() {
      return lerJson(arq('fila.json'), []);
    },
    async salvarFila(f) {
      await gravarJson(arq('fila.json'), f.slice(0, 500));
    },
  };
}

// Garante voz única para cada personagem e escala. Altera o objeto e devolve true se mudou algo.
export function sincronizarVozes(c) {
  const usadas = new Set();
  let mudou = false;
  const garantir = (obj) => {
    const atual = obj.voz_id ? normalizarVozId(obj.voz_id) : null;
    if (atual && !usadas.has(atual)) {
      obj.voz_id = atual;
      usadas.add(atual);
      return;
    }
    obj.voz_id = alocarVozLivre(usadas);
    usadas.add(obj.voz_id);
    mudou = true;
  };
  for (const p of c.personagens) garantir(p);
  for (const e of c.escalas) garantir(e);
  return mudou;
}

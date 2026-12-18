// Leitura/escrita de arquivos JSON do repositório (somente Node).
import fs from 'node:fs/promises';
import path from 'node:path';

export async function lerJson(caminho, padrao) {
  try {
    return JSON.parse(await fs.readFile(caminho, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return padrao;
    throw err;
  }
}

export async function gravarJson(caminho, dados) {
  await fs.mkdir(path.dirname(caminho), { recursive: true });
  await fs.writeFile(caminho, JSON.stringify(dados, null, 2) + '\n', 'utf8');
}

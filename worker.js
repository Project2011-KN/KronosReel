// KronosReel — 1 vídeo por execução do cron, até a meta diária de 2 h.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { META_DIARIA_SEG, MODELOS_IA1, MODELOS_IA2, MODELO_IA3_GEMINI, MODELOS_IA3_FALLBACK } from './lib/config.js';
import { dataBRT, metaConcluida, segundosRestantes } from './lib/meta.js';
import { alocarVozLivre, normalizarVozId } from './lib/voz.js';
import { extrairJson, validarRoteiro, normalizarRoteiro } from './lib/roteiro.js';
import { promptIA1, promptIA2, promptIA3 } from './lib/prompts.js';
import { chamarOpenRouter, chamarGemini, executarCadeia } from './lib/llm.js';
import { sb } from './lib/supabase.js';
import { sintetizarFala, gerarImagem, montarCena, concatenar, duracaoSeg } from './lib/media.js';
import { validarCadastro, regraVisualPara, escolherEscala } from './lib/dominio.js';
import { lerJson, gravarJson } from './lib/arquivos.js';

const CAMINHOS = {
  cadastro: 'data/cadastro.json',
  controle: 'data/controle.json',
  fila: 'data/fila.json',
  out: 'out',
  tmp: 'tmp',
};
const FONTE = process.env.FONT_PATH || '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';

async function existeFonte() {
  try {
    await fs.access(FONTE);
    return FONTE;
  } catch {
    return null;
  }
}

// 1) Sincroniza o cadastro (data/cadastro.json) com o Supabase e garante vozes exclusivas.
async function sincronizarCadastro(cadastro) {
  const erros = validarCadastro(cadastro);
  if (erros.length) throw new Error(`Cadastro inválido: ${erros.join('; ')}`);

  const registradas = await sb.listar('vozes_usadas', 'select=voz_id,origem');
  const donos = new Map(registradas.map((r) => [normalizarVozId(r.voz_id) ?? r.voz_id, r.origem]));
  let mudou = false;

  const reservar = (entidade, origem) => {
    const atual = entidade.voz_id ? normalizarVozId(entidade.voz_id) : null;
    if (!atual || (donos.has(atual) && donos.get(atual) !== origem)) {
      entidade.voz_id = alocarVozLivre(donos.keys());
      mudou = true;
    } else {
      entidade.voz_id = atual;
    }
    donos.set(entidade.voz_id, origem);
  };
  for (const p of cadastro.personagens) reservar(p, `personagem:${p.id}`);
  for (const e of cadastro.escalas) reservar(e, `escala:${e.id}`);

  // Ordem importa: vozes_usadas primeiro (chave estrangeira), depois personagens e escalas.
  await sb.upsert('vozes_usadas', [...donos].map(([voz_id, origem]) => ({ voz_id, origem })), 'voz_id', true);
  await sb.upsert('perfis', cadastro.perfis.map((p) => ({
    id: p.id, nome: p.nome, plataforma: p.plataforma, estilo_visual: p.estilo_visual,
    playlist: p.playlist ?? '', ativo: p.ativo !== false,
  })), 'id');
  await sb.upsert('personagens', cadastro.personagens.map((p) => ({
    id: p.id, nome: p.nome, estilo_base: p.estilo_base, descricao_visual: p.descricao_visual ?? '', voz_id: p.voz_id,
  })), 'id');
  await sb.upsert('escalas', cadastro.escalas.map((e) => ({
    id: e.id, personagem_id: e.personagem_id, perfil_id: e.perfil_id, voz_id: e.voz_id,
  })), 'id');

  if (mudou) {
    await gravarJson(CAMINHOS.cadastro, cadastro);
    console.log('Vozes atribuídas e cadastro atualizado.');
  }
}

async function ultimosUsos() {
  const linhas = await sb.listar('escalas', 'select=id,ultimo_uso');
  return Object.fromEntries(linhas.map((l) => [l.id, l.ultimo_uso ? Date.parse(l.ultimo_uso) : 0]));
}

// 2) Roteiro: IA 01 → IA 02 → IA 03 (JSON validado, com re-prompt automático).
async function gerarRoteiro({ perfil, personagem, regra, vozId }) {
  const semente = crypto.randomUUID();
  const ia1 = await executarCadeia(MODELOS_IA1.map((modelo) => ({
    nome: `ia1:${modelo}`,
    executar: () => {
      const p = promptIA1({ perfil, personagem, regra, semente });
      return chamarOpenRouter({ modelo, ...p });
    },
  })));

  const ia2 = await executarCadeia(MODELOS_IA2.map((modelo) => ({
    nome: `ia2:${modelo}`,
    executar: () => {
      const p = promptIA2({ perfil, rascunho: ia1.texto });
      return chamarOpenRouter({ modelo, ...p });
    },
  })));

  let erroAnterior = null;
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    const p = promptIA3({ perfil, personagem, regra, voz: vozId, rascunho: ia1.texto, criticas: ia2.texto, erroAnterior });
    const ia3 = await executarCadeia([
      { nome: `ia3:gemini:${MODELO_IA3_GEMINI}`, executar: () => chamarGemini({ modelo: MODELO_IA3_GEMINI, prompt: `${p.sistema}\n\n${p.usuario}` }) },
      ...MODELOS_IA3_FALLBACK.map((modelo) => ({
        nome: `ia3:${modelo}`,
        executar: () => chamarOpenRouter({ modelo, ...p, json: true }),
      })),
    ]);
    try {
      const bruto = extrairJson(ia3.texto);
      const erros = validarRoteiro(bruto);
      if (erros.length === 0) {
        return { roteiro: normalizarRoteiro(bruto, { plataforma: perfil.plataforma, vozId, regraVisual: regra, nomePersonagem: personagem.nome }), modelo: ia3.nome };
      }
      erroAnterior = erros.join('; ');
    } catch (err) {
      erroAnterior = err.message;
    }
    console.warn(`[ia3] tentativa ${tentativa} inválida — ${erroAnterior}`);
  }
  throw new Error('IA 03 não produziu JSON válido após 3 tentativas');
}

// 3) Mídia: fala → imagem → cena (com câmera) → vídeo final 9:16.
async function produzirVideo(roteiro) {
  const id = crypto.randomUUID();
  const pasta = path.join(CAMINHOS.tmp, id);
  await fs.mkdir(pasta, { recursive: true });
  await fs.mkdir(CAMINHOS.out, { recursive: true });
  const fonte = await existeFonte();
  const seed = Math.floor(Math.random() * 1e9); // mesma semente nas cenas para consistência visual
  const clipes = [];

  for (const cena of roteiro.cenas) {
    const i = cena.ordem;
    const audio = path.join(pasta, `fala-${i}.mp3`);
    const imagem = path.join(pasta, `img-${i}.png`);
    const clipe = path.join(pasta, `clipe-${i}.mp4`);
    await sintetizarFala({ texto: cena.fala, vozId: roteiro.voz_exclusiva_id, arquivo: audio });
    const promptImagem = [
      roteiro.personagem.descricao_visual_final,
      roteiro.prompt_completo_video,
      cena.visual_prompt,
      'vertical 9:16, cinematic, consistent character design',
    ].filter(Boolean).join('. ');
    const origem = await gerarImagem({ prompt: promptImagem, seed, arquivo: imagem });
    console.log(`cena ${i}: imagem por ${origem}`);
    await montarCena({ imagem, audio, saida: clipe, movimento: cena.camera_motion, legenda: cena.legenda_destaque, pasta, fonte });
    clipes.push(clipe);
  }

  const final = path.join(CAMINHOS.out, `${dataBRT()}-${id.slice(0, 8)}.mp4`);
  await concatenar({ arquivos: clipes, saida: final, pasta });
  const dur = Math.ceil(await duracaoSeg(final));
  return { final, dur, id, pasta };
}

// 4) Registro: banco (controle diário, vídeo, último uso) + arquivos públicos do front.
async function registrar({ produzido, roteiro, escala, perfil, personagem, modelo }) {
  const hoje = dataBRT();
  const atual = (await sb.listar('controle_diario', `data_ref=eq.${hoje}&select=segundos_acumulados`))[0];
  const acumulado = Number(atual?.segundos_acumulados ?? 0) + produzido.dur;
  const status = metaConcluida(acumulado) ? 'META_CONCLUIDA' : 'em_andamento';

  await sb.upsert('controle_diario', [{ data_ref: hoje, segundos_acumulados: acumulado, status }], 'data_ref');
  await sb.inserir('videos', {
    id: produzido.id,
    escala_id: escala.id,
    perfil_id: perfil.id,
    personagem_id: personagem.id,
    plataforma: roteiro.plataforma,
    titulo: roteiro.titulo,
    legenda: roteiro.legenda,
    hashtags: roteiro.hashtags,
    duracao_seg: produzido.dur,
    roteiro_json: roteiro,
    arquivo: path.basename(produzido.final),
    modelo_roteiro: modelo,
    status: 'pronto',
  });
  await sb.atualizar('escalas', `id=eq.${escala.id}`, { ultimo_uso: new Date().toISOString() });

  const fila = await lerJson(CAMINHOS.fila, []);
  fila.unshift({
    id: produzido.id,
    criado_em: new Date().toISOString(),
    data_ref: hoje,
    plataforma: roteiro.plataforma,
    perfil: perfil.nome,
    personagem: personagem.nome,
    titulo: roteiro.titulo,
    legenda: roteiro.legenda,
    hashtags: roteiro.hashtags,
    duracao_seg: produzido.dur,
    status: 'pronto',
    arquivo: path.basename(produzido.final),
  });
  await gravarJson(CAMINHOS.fila, fila.slice(0, 500));
  await gravarJson(CAMINHOS.controle, {
    data_ref: hoje,
    segundos_acumulados: acumulado,
    restantes: segundosRestantes(acumulado),
    meta: META_DIARIA_SEG,
    status,
    atualizado_em: new Date().toISOString(),
  });
  return { acumulado, status };
}

async function main() {
  const hoje = dataBRT();
  await sb.upsert('controle_diario', [{ data_ref: hoje, segundos_acumulados: 0, status: 'em_andamento' }], 'data_ref', true);
  const controle = (await sb.listar('controle_diario', `data_ref=eq.${hoje}&select=*`))[0];
  if (metaConcluida(controle.segundos_acumulados)) {
    console.log('META_CONCLUIDA');
    return;
  }

  const cadastro = await lerJson(CAMINHOS.cadastro, null);
  if (!cadastro) throw new Error(`${CAMINHOS.cadastro} ausente`);
  await sincronizarCadastro(cadastro);

  const escolhido = escolherEscala(cadastro, await ultimosUsos());
  if (!escolhido) {
    console.log('SEM_ESCALAS: cadastre um perfil, um personagem e uma escala ativa.');
    return;
  }
  const { escala, perfil, personagem } = escolhido;
  const regra = regraVisualPara(personagem, perfil);
  console.log(`Escala ${escala.id}: ${personagem.nome} em ${perfil.nome} (${perfil.plataforma}), regra ${regra}`);

  const { roteiro, modelo } = await gerarRoteiro({ perfil, personagem, regra, vozId: escala.voz_id });
  console.log(`Roteiro pronto: "${roteiro.titulo}" (${modelo})`);

  const produzido = await produzirVideo(roteiro);
  const resultado = await registrar({ produzido, roteiro, escala, perfil, personagem, modelo });
  await fs.rm(produzido.pasta, { recursive: true, force: true });

  console.log(`Vídeo ${produzido.dur}s → acumulado ${resultado.acumulado}/${META_DIARIA_SEG}s (${resultado.status})`);
}

main().catch((err) => {
  console.error(`Falha no worker: ${err.message}`);
  process.exitCode = 1;
});

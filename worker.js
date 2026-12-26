// KronosReel — 1 vídeo por execução do cron, até a meta diária de 2 h.
// Dados ficam em data/*.json, versionados no próprio repositório.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { META_DIARIA_SEG, MODELOS_IA1, MODELOS_IA2, MODELO_IA3_GEMINI, MODELOS_IA3_FALLBACK } from './lib/config.js';
import { dataBRT, metaConcluida, segundosRestantes } from './lib/meta.js';
import { extrairJson, validarRoteiro, normalizarRoteiro } from './lib/roteiro.js';
import { promptIA1, promptIA2, promptIA3 } from './lib/prompts.js';
import { chamarOpenRouter, chamarGemini, executarCadeia } from './lib/llm.js';
import { sintetizarFala, gerarImagem, montarCena, concatenar, duracaoSeg } from './lib/media.js';
import { escolherEscala, regraVisualPara } from './lib/dominio.js';
import { criarStore, sincronizarVozes } from './lib/store.js';

const PASTA_TMP = 'tmp';
const PASTA_OUT = 'out';
const FONTE = process.env.FONT_PATH || '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';

async function fonteDisponivel() {
  try {
    await fs.access(FONTE);
    return FONTE;
  } catch {
    return null;
  }
}

// IA 01 → IA 02 → IA 03 (JSON validado, com re-prompt automático).
async function gerarRoteiro({ perfil, personagem, regra, vozId }) {
  const semente = crypto.randomUUID();
  const ia1 = await executarCadeia(MODELOS_IA1.map((modelo) => ({
    nome: `ia1:${modelo}`,
    executar: () => chamarOpenRouter({ modelo, ...promptIA1({ perfil, personagem, regra, semente }) }),
  })));

  const ia2 = await executarCadeia(MODELOS_IA2.map((modelo) => ({
    nome: `ia2:${modelo}`,
    executar: () => chamarOpenRouter({ modelo, ...promptIA2({ perfil, rascunho: ia1.texto }) }),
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
        const roteiro = normalizarRoteiro(bruto, {
          plataforma: perfil.plataforma, vozId, regraVisual: regra, nomePersonagem: personagem.nome,
        });
        return { roteiro, modelo: ia3.nome };
      }
      erroAnterior = erros.join('; ');
    } catch (err) {
      erroAnterior = err.message;
    }
    console.warn(`[ia3] tentativa ${tentativa} inválida — ${erroAnterior}`);
  }
  throw new Error('IA 03 não produziu JSON válido após 3 tentativas');
}

// Fala → imagem → cena com câmera e legenda → vídeo final 9:16.
async function produzirVideo(roteiro) {
  const id = crypto.randomUUID();
  const pasta = path.join(PASTA_TMP, id);
  await fs.mkdir(pasta, { recursive: true });
  await fs.mkdir(PASTA_OUT, { recursive: true });
  const fonte = await fonteDisponivel();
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

  const final = path.join(PASTA_OUT, `${dataBRT()}-${id.slice(0, 8)}.mp4`);
  await concatenar({ arquivos: clipes, saida: final, pasta });
  const dur = Math.ceil(await duracaoSeg(final));
  return { final, dur, id, pasta };
}

async function main() {
  const store = criarStore();
  const hoje = dataBRT();
  const controle = await store.controleDoDia(hoje);
  if (metaConcluida(controle.segundos_acumulados)) {
    await store.salvarControle({ ...controle, status: 'META_CONCLUIDA' });
    console.log('META_CONCLUIDA');
    return;
  }

  const cadastro = await store.cadastro();
  if (sincronizarVozes(cadastro)) {
    await store.salvarCadastro(cadastro);
    console.log('Vozes exclusivas atribuídas e salvas.');
  }

  const ultimosUsos = Object.fromEntries(
    cadastro.escalas.map((e) => [e.id, e.ultimo_uso ? Date.parse(e.ultimo_uso) : 0]),
  );
  const escolhido = escolherEscala(cadastro, ultimosUsos);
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

  const acumulado = Number(controle.segundos_acumulados || 0) + produzido.dur;
  const status = metaConcluida(acumulado) ? 'META_CONCLUIDA' : 'em_andamento';
  await store.salvarControle({
    data_ref: hoje,
    segundos_acumulados: acumulado,
    restantes: segundosRestantes(acumulado),
    meta: META_DIARIA_SEG,
    status,
    atualizado_em: new Date().toISOString(),
  });

  const fila = await store.fila();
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
    modelo_roteiro: modelo,
    status: 'pronto',
    arquivo: path.basename(produzido.final),
  });
  await store.salvarFila(fila);

  escala.ultimo_uso = new Date().toISOString();
  await store.salvarCadastro(cadastro);
  await fs.rm(produzido.pasta, { recursive: true, force: true });

  console.log(`Vídeo ${produzido.dur}s → acumulado ${acumulado}/${META_DIARIA_SEG}s (${status})`);
}

main().catch((err) => {
  console.error(`Falha no worker: ${err.message}`);
  process.exitCode = 1;
});

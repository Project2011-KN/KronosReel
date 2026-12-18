// Áudio (Edge-TTS), imagens (Pollinations, sem chave) e montagem de vídeo (ffmpeg). Somente Node.
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { FPS, RESOLUCAO } from './config.js';
import { interpretarVozId, comSinal } from './voz.js';
import { montarFiltroCena, quebrarLinhas } from './filtros.js';

export function executar(cmd, args, { timeoutMs = 300000 } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    const relogio = setTimeout(() => {
      p.kill('SIGKILL');
      reject(new Error(`${cmd} excedeu ${timeoutMs} ms`));
    }, timeoutMs);
    p.on('error', (e) => {
      clearTimeout(relogio);
      reject(e);
    });
    p.on('close', (code) => {
      clearTimeout(relogio);
      if (code === 0) resolve({ out, err });
      else reject(new Error(`${cmd} saiu com código ${code}: ${err.slice(-600)}`));
    });
  });
}

export async function sintetizarFala({ texto, vozId, arquivo }) {
  const v = interpretarVozId(vozId);
  if (!v) throw new Error(`Voz inválida: ${vozId}`);
  const python = process.env.PYTHON_BIN || 'python3';
  await executar(python, [
    '-m', 'edge_tts',
    `--voice=${v.base}`,
    `--pitch=${comSinal(v.pitchHz)}Hz`,
    `--rate=${comSinal(v.ratePct)}%`,
    '--text', texto,
    '--write-media', arquivo,
  ], { timeoutMs: 180000 });
  const st = await fs.stat(arquivo);
  if (st.size < 500) throw new Error('Áudio TTS vazio');
}

export async function duracaoSeg(arquivo) {
  const { out } = await executar('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', arquivo]);
  const d = Number(out.trim());
  if (!Number.isFinite(d) || d <= 0) throw new Error(`Duração inválida em ${arquivo}`);
  return d;
}

export async function criarFundo(arquivo, cor = '0x1b2233') {
  await executar('ffmpeg', ['-y', '-f', 'lavfi', '-i', `color=c=${cor}:s=${RESOLUCAO.largura}x${RESOLUCAO.altura}`, '-frames:v', '1', arquivo]);
}

// Tenta a imagem gerada por IA (Pollinations, sem chave); se falhar, usa fundo sólido.
export async function gerarImagem({ prompt, seed, arquivo }) {
  const texto = prompt.slice(0, 600);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(texto)}?width=${RESOLUCAO.largura}&height=${RESOLUCAO.altura}&seed=${seed}&nologo=true&model=flux`;
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const tipo = res.headers.get('content-type') || '';
      if (!tipo.startsWith('image/')) throw new Error(`tipo inesperado: ${tipo}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 5000) throw new Error('imagem pequena demais');
      await fs.writeFile(arquivo, buf);
      return 'ia';
    } catch (err) {
      console.warn(`[imagem] tentativa ${tentativa} falhou — ${err.message}`);
    }
  }
  await criarFundo(arquivo);
  return 'fundo';
}

export async function montarCena({ imagem, audio, saida, movimento, legenda, pasta, fonte }) {
  const dur = (await duracaoSeg(audio)) + 0.4;
  const frames = Math.ceil(dur * FPS);
  let arquivoTexto = null;
  if (legenda && fonte) {
    arquivoTexto = path.join(pasta, `${path.basename(saida)}.txt`);
    await fs.writeFile(arquivoTexto, quebrarLinhas(legenda, 22), 'utf8');
  }
  const filtro = montarFiltroCena({ movimento, frames, fonte: arquivoTexto ? fonte : null, arquivoTexto });
  await executar('ffmpeg', [
    '-y',
    '-i', imagem,
    '-i', audio,
    '-filter_complex', `[0:v]${filtro}[v];[1:a]apad,aresample=44100[a]`,
    '-map', '[v]', '-map', '[a]',
    '-t', dur.toFixed(2),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
    '-c:a', 'aac', '-b:a', '128k',
    saida,
  ], { timeoutMs: 300000 });
  return dur;
}

export async function concatenar({ arquivos, saida, pasta }) {
  const lista = path.join(pasta, 'lista.txt');
  await fs.writeFile(lista, arquivos.map((a) => `file '${path.resolve(a).replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
  await executar('ffmpeg', [
    '-y', '-f', 'concat', '-safe', '0', '-i', lista,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart',
    saida,
  ], { timeoutMs: 600000 });
}

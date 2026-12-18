// Filtros de vídeo (puros, testáveis). Movimentos de câmera via zoompan.
import { FPS } from './config.js';

export function expressoesMovimento(movimento, frames) {
  const F = Math.max(1, frames);
  const centro = { x: 'iw/2-(iw/zoom/2)', y: 'ih/2-(ih/zoom/2)' };
  switch (movimento) {
    case 'zoom_in':
      return { z: 'min(zoom+0.0015,1.3)', ...centro };
    case 'zoom_out':
      return { z: 'if(lte(zoom,1.0),1.3,max(1.001,zoom-0.0015))', ...centro };
    case 'pan_left':
      return { z: '1.2', x: `(iw-iw/zoom)*(1-on/${F})`, y: centro.y };
    case 'pan_right':
      return { z: '1.2', x: `(iw-iw/zoom)*on/${F}`, y: centro.y };
    case 'static_pulse':
      return { z: '1.06+0.03*sin(on/10)', ...centro };
    default:
      throw new Error(`Movimento de câmera inválido: ${movimento}`);
  }
}

export function montarFiltroCena({ movimento, frames, fonte = null, arquivoTexto = null }) {
  const { z, x, y } = expressoesMovimento(movimento, frames);
  const partes = [
    'scale=2160:3840:force_original_aspect_ratio=increase',
    'crop=2160:3840',
    `zoompan=z='${z}':x='${x}':y='${y}':d=${frames}:s=1080x1920:fps=${FPS}`,
  ];
  if (fonte && arquivoTexto) {
    partes.push(`drawtext=fontfile='${fonte}':textfile='${arquivoTexto}':fontsize=58:fontcolor=white:borderw=4:bordercolor=black:x=(w-text_w)/2:y=h*0.72`);
  }
  partes.push('format=yuv420p');
  return partes.join(',');
}

// Quebra texto em linhas de até `max` caracteres (para a legenda na tela).
export function quebrarLinhas(texto, max = 22) {
  const palavras = String(texto ?? '').split(/\s+/).filter(Boolean);
  const linhas = [];
  let atual = '';
  for (const p of palavras) {
    if ((atual + ' ' + p).trim().length > max && atual) {
      linhas.push(atual);
      atual = p;
    } else {
      atual = (atual + ' ' + p).trim();
    }
  }
  if (atual) linhas.push(atual);
  return linhas.join('\n');
}

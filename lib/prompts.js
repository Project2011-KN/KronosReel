// Prompts das 4 etapas. Cada função devolve { sistema, usuario }.
const TEXTO_REGRA = {
  adaptar_estilo: 'Adapte a ficha visual base do personagem à estética do perfil destino, mantendo traços reconhecíveis.',
  recriar_100_aparencia: 'Recrie 100% da aparência física (rosto, cabelo, vestuário, paleta e acessórios) para que a conta nunca pareça duplicada.',
};

export function promptIA1({ perfil, personagem, regra, semente }) {
  return {
    sistema: 'Você é roteirista de vídeos curtos verticais (9:16) em português do Brasil. Escreva histórias originais e inéditas.',
    usuario: [
      `Plataforma: ${perfil.plataforma}`,
      `Perfil: ${perfil.nome}`,
      `Estilo visual: ${perfil.estilo_visual}`,
      `Playlist: ${perfil.playlist || '—'}`,
      `Personagem: ${personagem.nome}. ${personagem.descricao_visual || ''}`,
      `Regra visual: ${TEXTO_REGRA[regra]}`,
      `Semente inédita: ${semente}`,
      '',
      'Escreva um rascunho de 3 a 6 cenas com a fala de cada uma.',
      'Obrigatório: gancho nos primeiros 3 segundos, tensão crescente e clímax.',
    ].join('\n'),
  };
}

export function promptIA2({ perfil, rascunho }) {
  const fechamento = perfil.plataforma === 'tiktok'
    ? 'TikTok: enquete A/B, escolha 1/2 ou gancho de loop.'
    : 'YouTube Shorts: arco fechado, reviravolta ou gancho seriado para Parte 2.';
  return {
    sistema: 'Você é analista de retenção de vídeos curtos. Seja objetivo e crítico.',
    usuario: [
      `Plataforma: ${perfil.plataforma}`,
      `Rascunho:\n${rascunho}`,
      '',
      'Avalie: (1) força do gancho nos 0–3 s; (2) cortes de ritmo; (3) clareza do conflito e da regra; (4) força do fechamento.',
      `Fechamento esperado — ${fechamento}`,
      'Termine com uma lista "criticas_obrigatorias" com itens concretos e acionáveis.',
    ].join('\n'),
  };
}

export function promptIA3({ perfil, personagem, regra, voz, rascunho, criticas, erroAnterior }) {
  const esqueleto = {
    plataforma: perfil.plataforma,
    aspect_ratio: '9:16',
    titulo: 'Título curto e magnético (máx. 60 caracteres)',
    legenda: 'Descrição pronta para postar',
    hashtags: ['#shorts'],
    duracao_alvo_seg: 90,
    voz_exclusiva_id: voz,
    personagem: { nome: personagem.nome, regra_visual: regra, descricao_visual_final: 'Aparência final para consistência entre cenas' },
    prompt_completo_video: 'Estilo visual, iluminação, paleta, enquadramento 9:16 e sequência dramática',
    cenas: [{
      ordem: 1, duracao_seg: 6, fala: 'Texto exato narrado nesta cena',
      visual_prompt: 'Prompt visual detalhado, 9:16', camera_motion: 'zoom_in',
      legenda_destaque: 'Texto curto para a tela',
    }],
  };
  return {
    sistema: 'Você é diretora de produção de vídeos curtos. Responda SOMENTE com JSON válido, sem texto fora do JSON.',
    usuario: [
      `Use exatamente voz_exclusiva_id = "${voz}" e regra_visual = "${regra}".`,
      `Camera_motion permitido: zoom_in, zoom_out, pan_left, pan_right, static_pulse.`,
      `Rascunho aprovado:\n${rascunho}`,
      `Críticas a incorporar:\n${criticas}`,
      erroAnterior ? `Sua resposta anterior foi rejeitada: ${erroAnterior}. Corrija e devolva o JSON completo.` : '',
      '',
      'Formato:',
      JSON.stringify(esqueleto, null, 2),
    ].filter(Boolean).join('\n'),
  };
}

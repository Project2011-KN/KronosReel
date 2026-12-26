# KronosReel

Fábrica autônoma de vídeos curtos 9:16 para **TikTok** e **YouTube Shorts**.
Pipeline: cron no GitHub Actions → worker Node.js → 3 etapas de IA gratuitas (texto) → Edge-TTS (voz) → imagem → ffmpeg (vídeo) → fila de publicação manual. Os dados ficam em arquivos JSON no próprio repositório, sem banco de dados.

![KronosReel](assets/kronosreel-capa.png)

## Regras
- Plataformas: somente `tiktok` e `youtube_shorts`.
- Meta diária: 7.200 s por dia (BRT). Ao atingir, o worker grava `META_CONCLUIDA` e para.
- Voz exclusiva por personagem e por escala, no formato `{voz_base}|{pitch}|{rate}`. O worker reatribui automaticamente se houver repetição.
- Personagem com o mesmo estilo base do perfil recria a aparência; estilo diferente adapta.
- Nenhuma senha de TikTok/YouTube é pedida ou guardada. A publicação é manual, a partir da fila.
- A chave do OpenRouter só existe nos Secrets do GitHub.

## Configuração
1. **GitHub Secrets** (Settings → Secrets and variables → Actions):
   - `OPENROUTER_API_KEY` (obrigatória)
   - `GEMINI_API_KEY` (opcional; sem ela a IA 03 usa o OpenRouter)
2. **Cadastro**: edite `data/cadastro.json` (perfis, personagens, escalas). O app também exporta esse arquivo.
3. **Workflows**:
   - `worker.yml` roda a cada 15 min e grava vídeos como artefato, além de atualizar `data/`.
   - `apk.yml` gera o APK de depuração a cada push na `main` (ou manualmente).

## Dados (`data/`)
- `cadastro.json`: perfis, personagens, escalas e vozes.
- `controle.json`: segundos produzidos no dia.
- `fila.json`: vídeos prontos para publicar.
- `receita.json`: registros reais de receita.

## Testes e execução local
```bash
npm test
export OPENROUTER_API_KEY=...
node worker.js      # produz no máximo um vídeo
```
Requer `ffmpeg`, `ffprobe` e `pip install -r requirements.txt` (edge-tts).

## Estrutura
- `index.html`, `style.css`, `app.js`: interface (cadastro, fila, meta, receita). Lê os dados do GitHub e usa a cópia local como reserva.
- `worker.js`: uma execução, um vídeo
- `lib/`: regras puras (voz, meta, roteiro, domínio), prompts, LLM, mídia e persistência (`store.js`)
- `scripts/build-web.mjs`: prepara `www/` para o Capacitor

## Limitações
- O cron do GitHub pode atrasar. Cada vídeo tem cerca de 30 a 90 s, então a meta de 2 h depende de várias execuções por dia.
- Os vídeos são curtos (cenas com imagem animada), não vídeos longos com cenas de movimento real.
- Edge-TTS usa o serviço online gratuito da Microsoft, que não é API oficial.
- Pollinations (imagens) é gratuito e sem chave; se falhar, o vídeo usa fundo sólido.

## Publicação automática no YouTube (Shorts)
1. No Google Cloud, crie um projeto, ative a **YouTube Data API v3** e configure a tela de consentimento OAuth (tipo Externo). Em *Credenciais*, crie um cliente OAuth do tipo **Aplicativo da Web** com o redirecionamento `http://localhost:8787/callback`.
2. No seu computador, defina `YOUTUBE_CLIENT_ID` e `YOUTUBE_CLIENT_SECRET` e rode `node scripts/gerar-token-youtube.mjs`. Autorize com a conta do canal e copie o refresh token.
3. No GitHub, crie os secrets `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` e `YOUTUBE_REFRESH_TOKEN`. Opcional: a variável `YOUTUBE_PRIVACY` (`private`, `unlisted` ou `public`; o padrão é `private`).

Limites: apps não verificados só publicam como privado. Apps em modo de teste perdem o refresh token em cerca de 7 dias, então publique o app na tela de consentimento. A cota padrão da API permite poucos uploads por dia, então volume alto exige pedido de aumento de cota.

# KronosReel

Fábrica autônoma de vídeos curtos 9:16 para **TikTok** e **YouTube Shorts**.
Pipeline: cron no GitHub Actions → worker Node.js → 3 etapas de IA gratuitas → TTS (Edge-TTS) → imagem → vídeo (ffmpeg) → fila de publicação manual. A interface é mobile e pode virar APK com Capacitor.

![KronosReel](assets/kronosreel-capa.png)

## Regras do sistema
- Plataformas: somente `tiktok` e `youtube_shorts`.
- Meta diária: 7.200 s (2 h) por dia BRT. Ao atingir, o worker grava `META_CONCLUIDA` e para de gastar cota.
- Voz exclusiva por escala no formato `{voz_base}|{pitch}|{rate}` (ex.: `pt-BR-AntonioNeural|-6Hz|+4%`). Nenhuma voz é reutilizada: validação no front, na tabela `vozes_usadas` (chave primária) e no worker antes da síntese.
- Personagem em outro perfil: sempre recebe nova voz. Mesmo estilo base → `recriar_100_aparencia`; estilo diferente → `adaptar_estilo`.
- Nenhuma senha de TikTok/YouTube é pedida ou armazenada. A publicação é manual, a partir da fila.
- Chaves só existem em GitHub Secrets. O front não contém chaves.
- Receita: somente registros reais (banco ou lançamento manual explícito).

## Configuração (uma vez)
1. **Supabase**: crie um projeto gratuito e execute `schema.sql` no SQL Editor.
2. **GitHub Secrets** (Settings → Secrets and variables → Actions):
   - `OPENROUTER_API_KEY` (obrigatória)
   - `SUPABASE_URL` e `SUPABASE_SERVICE_KEY` (obrigatórias)
   - `GEMINI_API_KEY` (opcional; sem ela a IA 03 usa o OpenRouter gratuito)
3. **Cadastro**: edite `data/cadastro.json` (ou use a aba Cadastro do app e importe/exporte o arquivo). Ids de perfis, personagens e escalas devem ser únicos.
4. **Workflows**: `worker.yml` roda a cada 15 min; `apk.yml` gera o APK de depuração a cada push na `main`.

## Uso local da interface
```bash
python3 -m http.server 8080   # na raiz do repositório
# abra http://localhost:8080 no navegador (módulos ES precisam de servidor)
```

## Testes e execução local do worker
```bash
npm test                              # regras de negócio, voz, meta, roteiro, filtros
pip install -r requirements.txt       # edge-tts
export OPENROUTER_API_KEY=... SUPABASE_URL=... SUPABASE_SERVICE_KEY=...
node worker.js                        # produz no máximo um vídeo
```
Requer `ffmpeg` e `ffprobe` no PATH.

## Estrutura
- `index.html`, `style.css`, `app.js`: interface (cadastro, fila, meta, receita)
- `worker.js`: orquestra uma execução (1 vídeo)
- `lib/config.js`: constantes e modelos de IA
- `lib/voz.js`, `lib/dominio.js`, `lib/roteiro.js`, `lib/meta.js`: regras puras
- `lib/prompts.js`: prompts das IAs 01, 02 e 03
- `lib/llm.js`: OpenRouter e Gemini com retry exponencial e fallback
- `lib/media.js`, `lib/filtros.js`: Edge-TTS, imagem e ffmpeg
- `lib/supabase.js`, `lib/arquivos.js`: persistência
- `data/`: cadastro, fila, controle diário e receita públicos (lidos pelo app)
- `out/`: MP4 gerados (não versionados; ficam como artefato do Actions)

## Limitações conhecidas
- O cron do GitHub pode atrasar execuções. A meta de 2 h depende de vários vídeos por dia (um vídeo de ~90 s exige ~80 execuções bem-sucedidas), então a meta pode não fechar em um único dia se houver atrasos ou falhas.
- Edge-TTS usa o serviço online gratuito da Microsoft (sem chave), que não é uma API oficial e pode mudar.
- As imagens vêm do Pollinations (gratuito, sem chave); se falharem, o vídeo usa fundo sólido.
- Os MP4 não são commitados; baixe-os em Actions → Artifacts.

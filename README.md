# KronosReel

Fábrica autônoma de vídeos curtos 9:16 (TikTok e YouTube Shorts).
Pipeline: GitHub Actions (cron) → worker Node.js → 4 IAs gratuitas → fila de publicação. Interface mobile em HTML/JS, empacotável como APK (Capacitor/WebView).

## Regras principais
- Plataformas aceitas: `tiktok` e `youtube_shorts` apenas.
- Meta diária: 7.200 s (2 h) de vídeo por dia UTC/BRT; ao atingir, o worker encerra com `META_CONCLUIDA`.
- Vozes Edge-TTS exclusivas no formato `{voz_base}|{pitch}|{rate}`, sem reutilização (UNIQUE no banco, checagem no front e no worker).
- Nenhuma senha de TikTok/YouTube é pedida ou armazenada. O app só gera a fila de publicação para upload manual.
- Chaves de API existem apenas em GitHub Secrets / variáveis de ambiente, nunca no front-end.
- Receita: exibida somente a partir de registros reais ou inserção manual.

## Variáveis de ambiente (GitHub Secrets)
- `OPENROUTER_API_KEY`
- `GEMINI_API_KEY`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_KEY`

## Estrutura
- `index.html`, `style.css`, `app.js`: interface e estado local
- `worker.js`: execução em lotes e pipeline de IAs
- `schema.sql`: tabelas PostgreSQL/Supabase
- `.github/workflows/worker.yml`: cron de execução

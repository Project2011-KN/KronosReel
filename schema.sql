CREATE TABLE IF NOT EXISTS plataformas (
  id TEXT PRIMARY KEY CHECK (id IN ('tiktok', 'youtube_shorts'))
);
INSERT INTO plataformas (id) VALUES ('tiktok'), ('youtube_shorts')
  ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS vozes_usadas (
  voz_id TEXT PRIMARY KEY,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS personagens (
  id BIGSERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  voz_id TEXT NOT NULL UNIQUE REFERENCES vozes_usadas(voz_id),
  descricao_visual TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS perfis (
  id BIGSERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  plataforma TEXT NOT NULL REFERENCES plataformas(id),
  estilo_visual TEXT NOT NULL,
  playlist TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS videos (
  id BIGSERIAL PRIMARY KEY,
  perfil_id BIGINT NOT NULL REFERENCES perfis(id),
  personagem_id BIGINT REFERENCES personagens(id),
  plataforma TEXT NOT NULL REFERENCES plataformas(id),
  titulo TEXT NOT NULL CHECK (char_length(titulo) <= 60),
  legenda TEXT,
  hashtags TEXT[] DEFAULT '{}',
  duracao_seg INTEGER NOT NULL CHECK (duracao_seg > 0),
  roteiro_json JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'fila' CHECK (status IN ('fila', 'pronto', 'publicado_manual', 'erro')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS controle_diario (
  data_ref DATE PRIMARY KEY,
  segundos_acumulados INTEGER NOT NULL DEFAULT 0 CHECK (segundos_acumulados >= 0),
  status TEXT NOT NULL DEFAULT 'em_andamento' CHECK (status IN ('em_andamento', 'META_CONCLUIDA'))
);

CREATE TABLE IF NOT EXISTS receita_real (
  id BIGSERIAL PRIMARY KEY,
  data_ref DATE NOT NULL,
  valor_brl NUMERIC(10,2) NOT NULL,
  origem TEXT NOT NULL CHECK (origem IN ('banco_real', 'manual')),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

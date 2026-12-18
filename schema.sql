-- KronosReel — schema Supabase (PostgreSQL). Executar uma vez no SQL Editor.
-- O worker usa a service key (ignora RLS); o front nunca acessa o banco.

create table if not exists plataformas (
  id text primary key check (id in ('tiktok', 'youtube_shorts'))
);
insert into plataformas (id) values ('tiktok'), ('youtube_shorts') on conflict do nothing;

-- Registro global de vozes: a chave primária impede reutilização entre perfis e personagens.
create table if not exists vozes_usadas (
  voz_id text primary key,               -- "{voz_base}|{pitch}|{rate}" (Edge-TTS)
  origem text not null,                  -- "personagem:<id>" ou "escala:<id>"
  criado_em timestamptz not null default now()
);

create table if not exists perfis (
  id text primary key,
  nome text not null,
  plataforma text not null references plataformas(id),
  estilo_visual text not null,
  playlist text not null default '',
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table if not exists personagens (
  id text primary key,
  nome text not null,
  estilo_base text not null,
  descricao_visual text not null default '',
  voz_id text unique references vozes_usadas(voz_id)
);

-- Escala = personagem usado em um perfil. Cada escala tem voz exclusiva (regra 2.2).
create table if not exists escalas (
  id text primary key,
  personagem_id text not null references personagens(id) on delete cascade,
  perfil_id text not null references perfis(id) on delete cascade,
  voz_id text unique references vozes_usadas(voz_id),
  ultimo_uso timestamptz,
  unique (personagem_id, perfil_id)
);

create table if not exists videos (
  id uuid primary key,
  escala_id text references escalas(id) on delete set null,
  perfil_id text references perfis(id) on delete set null,
  personagem_id text references personagens(id) on delete set null,
  plataforma text not null references plataformas(id),
  titulo text not null check (char_length(titulo) between 1 and 60),
  legenda text not null default '',
  hashtags text[] not null default '{}',
  duracao_seg integer not null check (duracao_seg > 0),
  roteiro_json jsonb not null,
  arquivo text not null,
  modelo_roteiro text,
  status text not null default 'pronto' check (status in ('pronto', 'publicado_manual', 'erro')),
  criado_em timestamptz not null default now()
);

create table if not exists controle_diario (
  data_ref date primary key,
  segundos_acumulados integer not null default 0 check (segundos_acumulados >= 0),
  status text not null default 'em_andamento' check (status in ('em_andamento', 'META_CONCLUIDA'))
);

-- Receita: somente registros reais (banco ou lançamento manual explícito).
create table if not exists receita_real (
  id bigint generated always as identity primary key,
  data_ref date not null,
  valor_brl numeric(10,2) not null check (valor_brl >= 0),
  origem text not null check (origem in ('banco_real', 'manual')),
  descricao text not null default '',
  criado_em timestamptz not null default now()
);

alter table plataformas enable row level security;
alter table vozes_usadas enable row level security;
alter table perfis enable row level security;
alter table personagens enable row level security;
alter table escalas enable row level security;
alter table videos enable row level security;
alter table controle_diario enable row level security;
alter table receita_real enable row level security;

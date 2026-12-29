-- =====================================================================
-- Espace admin : quiz personnalisés (npm run db:admin)
-- Script ADDITIF et ré-exécutable : il ne supprime jamais rien, on peut le
-- lancer même avec des parties en base.
-- =====================================================================

-- Quiz créés depuis /admin. "data" = { rounds, final, boxes } (src/lib/quiz.ts).
-- Contient les bonnes réponses : aucun accès pour les navigateurs.
create table if not exists quizzes (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) between 1 and 80),
  mode       text not null default 'enfants' check (mode in ('enfants', 'adultes')),
  data       jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table quizzes enable row level security;

-- Copie du quiz prise au lancement de la partie : modifier ou supprimer le
-- quiz ensuite ne change rien aux parties déjà créées.
alter table game_secrets add column if not exists programme jsonb;

-- Essais de mot de passe ratés (blocage temporaire).
create table if not exists admin_attempts (
  id         bigint generated always as identity primary key,
  ip_hash    text not null,
  created_at timestamptz not null default now()
);
create index if not exists admin_attempts_ip on admin_attempts (ip_hash, created_at);
alter table admin_attempts enable row level security;

grant all on quizzes, admin_attempts to service_role;
revoke all on quizzes, admin_attempts from anon, authenticated;

-- Musiques et photos envoyées depuis /admin. Lecture par URL (noms aléatoires,
-- impossible à lister) ; l'envoi exige une autorisation signée par le serveur.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quiz-media', 'quiz-media', true, 20971520,
        array['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/x-wav', 'audio/ogg',
              'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

notify pgrst, 'reload schema';

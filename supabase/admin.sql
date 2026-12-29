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

-- « Qui de nous ? » : numéro stable de chaque joueur (answers.choice = joueur voté).
alter table players add column if not exists num bigint generated always as identity;

-- Estimation : ferme la question, le plus proche gagne (dessus ou dessous).
-- Même écart = mêmes points.
create or replace function close_estimate_question(p_game uuid, p_index int, p_value int, p_scale int[])
returns boolean language plpgsql as $$
begin
  update games
     set phase = 'results', updated_at = now()
   where id = p_game and phase = 'question' and question_index = p_index;
  if not found then return false; end if;

  with ranked as (
    select id, dense_rank() over (order by abs(p_value::bigint - choice) asc) as rk
      from answers
     where game_id = p_game and question_index = p_index
  )
  update answers a
     set points = coalesce(p_scale[r.rk], p_scale[array_length(p_scale, 1)]),
         is_correct = (r.rk = 1)
    from ranked r
   where a.id = r.id;

  perform bump_game(p_game);
  return true;
end $$;

-- « Qui de nous ? » : ceux qui ont voté pour la personne la plus citée marquent
-- p_points. Il faut au moins 2 votes sur la même personne.
create or replace function close_vote_question(p_game uuid, p_index int, p_points int)
returns boolean language plpgsql as $$
begin
  update games
     set phase = 'results', updated_at = now()
   where id = p_game and phase = 'question' and question_index = p_index;
  if not found then return false; end if;

  with votes as (
    select a.choice, count(*) as n
      from answers a
      join players p on p.game_id = a.game_id and p.num = a.choice
     where a.game_id = p_game and a.question_index = p_index
     group by a.choice
  )
  update answers a
     set points = p_points, is_correct = true
   where a.game_id = p_game and a.question_index = p_index
     and a.choice in (select choice from votes where n >= 2 and n = (select max(n) from votes));

  perform bump_game(p_game);
  return true;
end $$;

revoke execute on function close_estimate_question(uuid, int, int, int[]), close_vote_question(uuid, int, int)
  from public, anon, authenticated;
grant execute on function close_estimate_question(uuid, int, int, int[]), close_vote_question(uuid, int, int)
  to service_role;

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

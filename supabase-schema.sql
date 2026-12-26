-- Verso : comptes, notes, favoris, explications, XP, punchlines, edits, amis, commentaires, fil, listes et notifications (à coller dans l'éditeur SQL de Supabase, puis « Run »).
-- Sûr à relancer : tout est créé avec « if not exists » / « create or replace » ou supprimé avant d'être recréé.
--
-- Principe de sécurité : la RLS est activée sur chaque table. Tout le monde peut LIRE les profils, notes,
-- punchlines, explications et edits ; les favoris, listes, écoutes (saves), likes d'edits et le détail des XP (xp_events) ne
-- sont lisibles que par leur propriétaire ; le studio, l'activité et les listes ne le sont que par lui et ses amis ; les notifications, par leur seul destinataire. Seul le propriétaire peut créer, modifier ou supprimer ses lignes. Les droits sont aussi limités colonne par colonne :
-- un utilisateur ne peut pas s'attribuer de l'XP ni des likes depuis le navigateur.

-- ───────────────────────── profiles ─────────────────────────
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  avatar_url  text check (avatar_url is null or (avatar_url ~ '^https://' and char_length(avatar_url) <= 500)),
  bio         text check (char_length(bio) <= 280),
  xp          integer not null default 0 check (xp >= 0),
  created_at  timestamptz not null default now()
);

-- ───────────────────────── ratings ─────────────────────────
-- item_id : identifiant d'un album ou d'un son du catalogue (ex. 'al2', 's6'). item_type : 'album' ou 'single' (un son).
-- Une ligne = la note (score), l'avis écrit (review) et la date d'écoute (listened_on) d'un utilisateur sur un titre : tous facultatifs.
create table if not exists public.ratings (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  item_id     text not null check (char_length(item_id) between 1 and 60),
  item_type   text not null check (item_type in ('album', 'single')),
  score       numeric(2, 1) check (score between 0.5 and 5 and score * 2 = floor(score * 2)),
  review      text check (review is null or char_length(btrim(review)) between 1 and 600),
  listened_on date check (listened_on is null or (listened_on >= date '2000-01-01' and listened_on <= current_date + 1)),
  reviewed_at timestamptz, -- date de l'avis, posée par le serveur (déclencheur ci-dessous)
  created_at  timestamptz not null default now(),
  unique (user_id, item_type, item_id),
  constraint ratings_has_content check (score is not null or review is not null or listened_on is not null)
);
-- mise à jour d'une base créée avant l'avis et la date d'écoute (sans effet sinon)
alter table public.ratings alter column score drop not null;
alter table public.ratings add column if not exists review text
  check (review is null or char_length(btrim(review)) between 1 and 600);
alter table public.ratings add column if not exists listened_on date
  check (listened_on is null or (listened_on >= date '2000-01-01' and listened_on <= current_date + 1));
alter table public.ratings drop constraint if exists ratings_has_content;
alter table public.ratings add constraint ratings_has_content
  check (score is not null or review is not null or listened_on is not null);
alter table public.ratings add column if not exists reviewed_at timestamptz;
-- compteurs du volet social (fin du fichier), tenus par des déclencheurs : le navigateur ne peut pas les écrire
alter table public.ratings add column if not exists likes_count integer not null default 0 check (likes_count >= 0);
alter table public.ratings add column if not exists comments_count integer not null default 0 check (comments_count >= 0);
alter table public.ratings add column if not exists reports_count integer not null default 0 check (reports_count >= 0);
create index if not exists ratings_user_idx on public.ratings (user_id);
create index if not exists ratings_item_idx on public.ratings (item_type, item_id);

create or replace function public.ratings_review_date()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.review is null then
    new.reviewed_at := null;
  elsif tg_op = 'INSERT' or new.review is distinct from old.review then
    new.reviewed_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists ratings_review_date on public.ratings;
create trigger ratings_review_date before insert or update on public.ratings
  for each row execute function public.ratings_review_date();

-- ───────────────────────── saves ─────────────────────────
-- Une ligne = un favori (fav), un titre de « Ma liste » (list), un titre écouté (heard) ou mis de côté pour être noté
-- (rate, « À noter »). Retirer = supprimer la ligne.
create table if not exists public.saves (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('fav', 'list', 'heard', 'rate')),
  item_type   text not null check (item_type in ('album', 'single')),
  item_id     text not null check (char_length(item_id) between 1 and 60),
  created_at  timestamptz not null default now(),
  primary key (user_id, kind, item_type, item_id)
);
-- base créée avant « À noter » : la liste des sortes s'élargit (sans effet si c'est déjà fait)
alter table public.saves drop constraint if exists saves_kind_check;
alter table public.saves add constraint saves_kind_check check (kind in ('fav', 'list', 'heard', 'rate'));

-- ───────────────────────── catalogue des punchlines ─────────────────────────
-- Identifiants des punchlines du site (champ `l` des sons) ; is_open = « à décrypter » (sans explication dans le catalogue).
-- Sert à refuser une explication sur une punchline inventée. `npm run verifier` compare cette liste au catalogue :
-- après un ajout de punchlines, complète-la ici puis relance ce fichier.
create table if not exists public.catalog_punchlines (
  id       text primary key check (id ~ '^[A-Za-z0-9-]{1,60}$'),
  is_open  boolean not null,
  votes_count integer not null default 0 check (votes_count >= 0) -- votes pour l'explication du catalogue
);
alter table public.catalog_punchlines add column if not exists votes_count integer not null default 0 check (votes_count >= 0);
-- Aucune punchline au catalogue pour l'instant : elles sont toutes proposées par les membres (table punchlines). Pour en ajouter :
--   insert into public.catalog_punchlines (id, is_open) values
--   (lignes « ('a1', false), » entre les deux repères ci-dessous, sans les tirets)
--   on conflict (id) do update set is_open = excluded.is_open;
-- début liste
-- fin liste

-- ───────────────────────── explanations ─────────────────────────
-- kind : 'reponse' = explication d'une punchline (une par personne et par punchline), soumise au vote ; elle rapporte de l'XP
-- si la punchline est à décrypter (is_open), pas si c'est une autre version de l'explication du catalogue ;
-- 'explication' / 'analyse' = annotation d'une ligne (« Annoter cette ligne », sans XP). quote : passage visé.
create table if not exists public.explanations (
  id            text primary key check (id ~ '^[A-Za-z0-9-]{1,40}$'),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  punchline_id  text not null references public.catalog_punchlines (id),
  kind          text not null check (kind in ('reponse', 'explication', 'analyse')),
  text          text not null check (char_length(btrim(text)) >= 12 and char_length(text) <= case kind when 'reponse' then 400 else 600 end),
  quote         text not null default '' check (char_length(quote) <= 160),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  votes_count   integer not null default 0 check (votes_count >= 0) -- tenu à jour par explanation_votes_count
);
alter table public.explanations add column if not exists votes_count integer not null default 0 check (votes_count >= 0);
create unique index if not exists explanations_one_answer on public.explanations (user_id, punchline_id) where kind = 'reponse';
create index if not exists explanations_punchline_idx on public.explanations (punchline_id, created_at);

create or replace function public.explanations_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.text is distinct from old.text then
      new.updated_at := now(); -- pas quand seul le compteur de votes bouge
    end if;
    return new;
  end if;
  if (select count(*) from public.explanations where user_id = new.user_id) >= 500 then
    raise exception 'Limite de 500 explications atteinte';
  end if;
  return new;
end;
$$;
drop trigger if exists explanations_guard on public.explanations;
create trigger explanations_guard before insert or update on public.explanations
  for each row execute function public.explanations_guard();

-- ───────────────────────── explanation_votes ─────────────────────────
-- Une ligne = un vote ▲. La cible est soit l'explication d'un utilisateur (explanation_id), soit celle du catalogue
-- (catalog_id). Un vote par personne et par explication, imposé par les deux index uniques. Retirer = supprimer la ligne.
create table if not exists public.explanation_votes (
  id              bigint generated always as identity primary key,
  user_id         uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  explanation_id  text references public.explanations (id) on delete cascade,
  catalog_id      text references public.catalog_punchlines (id) on delete cascade,
  created_at      timestamptz not null default now(),
  constraint explanation_votes_one_target check (num_nonnulls(explanation_id, catalog_id) = 1)
);
create unique index if not exists explanation_votes_once on public.explanation_votes (user_id, explanation_id)
  where explanation_id is not null;
create unique index if not exists explanation_votes_catalog_once on public.explanation_votes (user_id, catalog_id)
  where catalog_id is not null;
create index if not exists explanation_votes_target_idx on public.explanation_votes (explanation_id);
create index if not exists explanation_votes_catalog_idx on public.explanation_votes (catalog_id);

-- Compteurs votes_count : le navigateur ne peut pas les écrire, seul ce déclencheur le fait.
create or replace function public.explanation_votes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.explanations set votes_count = votes_count + 1 where id = new.explanation_id;
    update public.catalog_punchlines set votes_count = votes_count + 1 where id = new.catalog_id;
  else
    update public.explanations set votes_count = greatest(0, votes_count - 1) where id = old.explanation_id;
    update public.catalog_punchlines set votes_count = greatest(0, votes_count - 1) where id = old.catalog_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.explanation_votes_count() from public, anon, authenticated;
drop trigger if exists explanation_votes_count on public.explanation_votes;
create trigger explanation_votes_count after insert or delete on public.explanation_votes
  for each row execute function public.explanation_votes_count();

-- ───────────────────────── xp_events ─────────────────────────
-- Une ligne = une action qui a rapporté de l'XP, une seule fois par cible (la clé primaire l'impose).
-- Personne n'écrit ici directement : tout passe par award_xp, qui met aussi profiles.xp à jour.
create table if not exists public.xp_events (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('txt', 'bty', 'val', 'me2', 'ed', 'rv')),
  ref         text not null check (ref ~ '^[A-Za-z0-9-]{1,60}$'),
  amount      integer not null check (amount > 0),
  created_at  timestamptz not null default now(),
  primary key (user_id, kind, ref)
);

-- Le navigateur dit QUOI (l'action et sa cible), jamais COMBIEN. Barème : garder identique à XP (src/data/community.js).
-- Renvoie le total d'XP du compte. Une action déjà récompensée ou au-delà de 100 par jour ne rapporte rien.
-- Vérifiés sur le serveur : l'avis d'album (rv), l'explication (txt) et sa prime (bty, pour la première réponse seulement),
-- et l'edit posté (ed, sa cible est le son). Demande (me2) et validation (val) : la punchline doit exister au catalogue.
create or replace function public.award_xp(p_kind text, p_ref text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid   uuid := auth.uid();
  pts   integer;
  total integer;
begin
  if uid is null then
    raise exception 'Connexion requise';
  end if;
  pts := case p_kind
    when 'txt' then 20 when 'bty' then 10 when 'val' then 5
    when 'me2' then 1 when 'ed' then 15 when 'rv' then 10 end;
  if pts is null or p_ref is null or p_ref !~ '^[A-Za-z0-9-]{1,60}$' then
    raise exception 'Action inconnue';
  end if;
  -- verrou sur le profil : deux appels simultanés passent l'un après l'autre
  select xp into total from public.profiles where id = uid for update;
  if not found then
    raise exception 'Profil introuvable';
  end if;
  if (p_kind = 'rv' and not exists (
        select 1 from public.ratings
        where user_id = uid and item_type = 'album' and item_id = p_ref and review is not null))
     or (p_kind in ('txt', 'bty') and not exists (
        select 1 from public.explanations where user_id = uid and punchline_id = p_ref and kind = 'reponse'))
     or (p_kind in ('txt', 'bty') and not exists ( -- une autre version d'une explication existante ne rapporte rien
        select 1 from public.catalog_punchlines where id = p_ref and is_open))
     or (p_kind = 'bty' and uid is distinct from (
        select user_id from public.explanations where punchline_id = p_ref and kind = 'reponse'
        order by created_at, id limit 1))
     or (p_kind = 'me2' and not exists (select 1 from public.catalog_punchlines where id = p_ref and is_open))
     or (p_kind = 'val' and not exists (select 1 from public.catalog_punchlines where id = p_ref))
     or (p_kind = 'val' and total < 500)
     or (p_kind = 'ed' and not exists (select 1 from public.edits where user_id = uid and track_id = p_ref))
     or (select count(*) from public.xp_events
         where user_id = uid and created_at > now() - interval '1 day') >= 100 then
    return total;
  end if;
  insert into public.xp_events (user_id, kind, ref, amount) values (uid, p_kind, p_ref, pts)
    on conflict do nothing;
  if found then
    update public.profiles set xp = xp + pts where id = uid returning xp into total;
  end if;
  return total;
end;
$$;
revoke execute on function public.award_xp(text, text) from public, anon;
grant execute on function public.award_xp(text, text) to authenticated;

-- Supprimer son explication reprend l'XP qu'elle a rapportée : pas d'XP pour un texte qui n'existe plus.
create or replace function public.explanations_take_back_xp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  lost integer;
begin
  -- même verrou que award_xp ; aucun profil = compte en cours de suppression, rien à faire
  perform 1 from public.profiles where id = old.user_id for update;
  if not found then
    return null;
  end if;
  with gone as (
    delete from public.xp_events
    where user_id = old.user_id and ref = old.punchline_id and kind in ('txt', 'bty')
    returning amount
  ) select coalesce(sum(amount), 0) into lost from gone;
  if lost > 0 then
    update public.profiles set xp = greatest(0, xp - lost) where id = old.user_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.explanations_take_back_xp() from public, anon, authenticated;
drop trigger if exists explanations_take_back_xp on public.explanations;
create trigger explanations_take_back_xp after delete on public.explanations
  for each row when (old.kind = 'reponse') execute function public.explanations_take_back_xp();

-- ───────────────────────── punchlines ─────────────────────────
-- Punchlines proposées par les utilisateurs : une phrase courte, jamais un couplet (droits d'auteur).
-- item_id : le son du catalogue visé, s'il existe. title / artist / tag : ce que le formulaire demande. context : anciennes
-- propositions seulement ; l'explication saisie avec la punchline est une ligne de `explanations` (proposal_id).
create table if not exists public.punchlines (
  id           text primary key default gen_random_uuid()::text check (char_length(id) <= 40),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  item_id      text check (item_id is null or char_length(item_id) between 1 and 60),
  title        text not null check (char_length(title) between 1 and 80),
  artist       text not null check (char_length(artist) between 1 and 60),
  tag          text not null check (char_length(tag) between 1 and 24),
  context      text not null default '' check (char_length(context) <= 280),
  text         text not null check (char_length(btrim(text)) between 12 and 140),
  likes_count  integer not null default 0 check (likes_count >= 0),
  created_at   timestamptz not null default now()
);
create index if not exists punchlines_user_idx on public.punchlines (user_id);
create index if not exists punchlines_item_idx on public.punchlines (item_id);

-- Une explication vise soit une punchline du catalogue (punchline_id), soit une punchline proposée (proposal_id), jamais
-- les deux ; elle est supprimée avec la punchline proposée. Pas d'XP dans ce cas : award_xp ne regarde que punchline_id.
alter table public.explanations alter column punchline_id drop not null;
alter table public.explanations add column if not exists proposal_id text references public.punchlines (id) on delete cascade;
alter table public.explanations drop constraint if exists explanations_one_target;
alter table public.explanations add constraint explanations_one_target
  check (num_nonnulls(punchline_id, proposal_id) = 1 and (proposal_id is null or kind = 'reponse'));
create unique index if not exists explanations_one_per_proposal on public.explanations (user_id, proposal_id)
  where proposal_id is not null;
create index if not exists explanations_proposal_idx on public.explanations (proposal_id);

-- ───────────────────────── punchline_reports ─────────────────────────
-- « Signaler » une punchline proposée par quelqu'un d'autre : une fois par personne. À 3 signalements elle n'est plus visible
-- que par son auteur (règle punchlines_read). Pour modérer : table punchlines, colonne reports_count, dans Supabase.
-- La retirer : supprimer la ligne. La rétablir : supprimer ses lignes de punchline_reports (le compteur suit).
create table if not exists public.punchline_reports (
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  punchline_id  text not null references public.punchlines (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (user_id, punchline_id)
);
create index if not exists punchline_reports_target_idx on public.punchline_reports (punchline_id);
alter table public.punchlines add column if not exists reports_count integer not null default 0 check (reports_count >= 0);

-- Limite : 30 signalements par jour et par personne. Compteur tenu ici seulement, le navigateur ne peut pas l'écrire.
create or replace function public.punchline_reports_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select count(*) from public.punchline_reports
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Limite de 30 signalements par jour atteinte';
  end if;
  return new;
end;
$$;
drop trigger if exists punchline_reports_limit on public.punchline_reports;
create trigger punchline_reports_limit before insert on public.punchline_reports
  for each row execute function public.punchline_reports_limit();

create or replace function public.punchline_reports_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.punchlines set reports_count = reports_count + 1 where id = new.punchline_id;
  else
    update public.punchlines set reports_count = greatest(0, reports_count - 1) where id = old.punchline_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.punchline_reports_count() from public, anon, authenticated;
drop trigger if exists punchline_reports_count on public.punchline_reports;
create trigger punchline_reports_count after insert or delete on public.punchline_reports
  for each row execute function public.punchline_reports_count();

-- ───────────────────────── punchline_votes ─────────────────────────
-- Une ligne = un vote ▲ pour une punchline proposée. Un par personne (clé primaire), jamais pour la sienne (règle
-- punchline_votes_insert_own). Retirer = supprimer la ligne. À 3 votes (VALID_AT, src/store/proposals.js) l'app l'affiche
-- « Validée » ; rien d'autre n'est stocké, le statut suit likes_count.
create table if not exists public.punchline_votes (
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  punchline_id  text not null references public.punchlines (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (user_id, punchline_id)
);
create index if not exists punchline_votes_target_idx on public.punchline_votes (punchline_id);

-- Compteur punchlines.likes_count : le navigateur ne peut pas l'écrire, seul ce déclencheur le fait.
create or replace function public.punchline_votes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.punchlines set likes_count = likes_count + 1 where id = new.punchline_id;
  else
    update public.punchlines set likes_count = greatest(0, likes_count - 1) where id = old.punchline_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.punchline_votes_count() from public, anon, authenticated;
drop trigger if exists punchline_votes_count on public.punchline_votes;
create trigger punchline_votes_count after insert or delete on public.punchline_votes
  for each row execute function public.punchline_votes_count();

-- Limites : 3 punchlines par son et par utilisateur, 200 au total (comme dans l'app).
create or replace function public.punchlines_limits()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.item_id is not null
     and (select count(*) from public.punchlines
          where user_id = new.user_id and item_id = new.item_id) >= 3 then
    raise exception 'Au plus 3 punchlines par son';
  end if;
  if (select count(*) from public.punchlines where user_id = new.user_id) >= 200 then
    raise exception 'Limite de 200 punchlines atteinte';
  end if;
  return new;
end;
$$;
drop trigger if exists punchlines_limits on public.punchlines;
create trigger punchlines_limits before insert on public.punchlines
  for each row execute function public.punchlines_limits();

-- ───────────────────────── edits ─────────────────────────
-- Un edit posté : l'adresse de la vidéo et de quoi l'afficher, jamais le fichier. album_id / track_id : le son du catalogue
-- auquel il est rattaché. L'auteur est le compte (user_id) : son pseudo est lu dans `profiles`, personne ne peut publier sous
-- celui d'un autre. L'app revérifie l'adresse à la lecture (src/lib/edit-link.js). Pour en retirer un : supprimer sa ligne.
create table if not exists public.edits (
  id          text primary key default gen_random_uuid()::text check (char_length(id) <= 40),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  url         text not null check (char_length(url) <= 300
                and url ~ '^https://(www\.|m\.)?(tiktok\.com|instagram\.com|youtube\.com|youtu\.be)/[^[:space:]?#]+$'),
  title       text not null default '' check (char_length(title) <= 48),
  album_id    text not null check (char_length(album_id) between 1 and 60),
  track_id    text not null check (char_length(track_id) between 1 and 60),
  tags        text[] not null default '{}' check (tags <@ array['fr', 'cl', 'mel', 'ego']),
  ambiance    text not null default 'neon' check (ambiance in ('rain', 'gold', 'vhs', 'dark', 'neon')),
  likes_count integer not null default 0 check (likes_count >= 0), -- tenu à jour par edit_likes_count
  created_at  timestamptz not null default now(),
  unique (user_id, url) -- un même lien ne se poste qu'une fois par personne
);
create index if not exists edits_recent_idx on public.edits (created_at desc);
create index if not exists edits_user_idx on public.edits (user_id);

-- Une ligne = un « j'aime ». Un par personne et par edit (clé primaire). Retirer = supprimer la ligne.
create table if not exists public.edit_likes (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  edit_id     text not null references public.edits (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, edit_id)
);
create index if not exists edit_likes_target_idx on public.edit_likes (edit_id);

-- Compteur edits.likes_count : le navigateur ne peut pas l'écrire, seul ce déclencheur le fait.
create or replace function public.edit_likes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.edits set likes_count = likes_count + 1 where id = new.edit_id;
  else
    update public.edits set likes_count = greatest(0, likes_count - 1) where id = old.edit_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.edit_likes_count() from public, anon, authenticated;
drop trigger if exists edit_likes_count on public.edit_likes;
create trigger edit_likes_count after insert or delete on public.edit_likes
  for each row execute function public.edit_likes_count();

-- Limites contre le spam : 20 edits par jour et 200 au total par personne.
create or replace function public.edits_limits()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (select count(*) from public.edits
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Limite de 20 edits par jour atteinte';
  end if;
  if (select count(*) from public.edits where user_id = new.user_id) >= 200 then
    raise exception 'Limite de 200 edits atteinte';
  end if;
  return new;
end;
$$;
drop trigger if exists edits_limits on public.edits;
create trigger edits_limits before insert on public.edits
  for each row execute function public.edits_limits();

-- ───────────────────────── création automatique du profil ─────────────────────────
-- À l'inscription, le pseudo vient des métadonnées (champ « username » du formulaire). Un pseudo invalide ou déjà pris
-- est remplacé par « user_xxxxxxxx » : l'inscription n'échoue jamais pour ça. Le pseudo n'a aucun rôle de sécurité.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  if wanted !~ '^[a-z0-9_]{3,20}$' or exists (select 1 from public.profiles where username = wanted) then
    wanted := 'user_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  insert into public.profiles (id, username) values (new.id, wanted);
  return new;
end;
$$;
-- fonction réservée au déclencheur : pas appelable depuis l'API
revoke execute on function public.handle_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── RLS ─────────────────────────
alter table public.profiles   enable row level security;
alter table public.ratings    enable row level security;
alter table public.punchlines enable row level security;
alter table public.saves      enable row level security;
alter table public.xp_events  enable row level security;
alter table public.explanations enable row level security;
alter table public.punchline_reports enable row level security;
alter table public.punchline_votes enable row level security;
alter table public.explanation_votes enable row level security;
alter table public.catalog_punchlines enable row level security;
alter table public.edits      enable row level security;
alter table public.edit_likes enable row level security;

-- lecture : tout le monde (visiteurs compris)
drop policy if exists "profiles_read" on public.profiles;
create policy "profiles_read" on public.profiles for select to anon, authenticated using (true);
drop policy if exists "ratings_read" on public.ratings;
-- un avis signalé par trois personnes n'est plus visible que par son auteur, comme une ligne qui n'a qu'une date d'écoute
create policy "ratings_read" on public.ratings for select to anon, authenticated
  using ((reports_count < 3 and (score is not null or review is not null)) or (select auth.uid()) = user_id);
drop policy if exists "punchlines_read" on public.punchlines;
create policy "punchlines_read" on public.punchlines for select to anon, authenticated
  using (reports_count < 3 or (select auth.uid()) = user_id);

-- profils : modification par le propriétaire ; pas d'insertion ni de suppression depuis l'API (déclencheur / cascade)
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- notes : le propriétaire crée, modifie, supprime
drop policy if exists "ratings_insert_own" on public.ratings;
create policy "ratings_insert_own" on public.ratings for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "ratings_update_own" on public.ratings;
create policy "ratings_update_own" on public.ratings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "ratings_delete_own" on public.ratings;
create policy "ratings_delete_own" on public.ratings for delete to authenticated
  using ((select auth.uid()) = user_id);

-- punchlines : l'auteur crée et supprime ; pas de modification, sinon le texte pourrait changer après avoir reçu ses votes
drop policy if exists "punchlines_insert_own" on public.punchlines;
create policy "punchlines_insert_own" on public.punchlines for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "punchlines_update_own" on public.punchlines;
drop policy if exists "punchlines_delete_own" on public.punchlines;
create policy "punchlines_delete_own" on public.punchlines for delete to authenticated
  using ((select auth.uid()) = user_id);

-- favoris, liste, écoutes : privés, le propriétaire lit, ajoute et retire
drop policy if exists "saves_read_own" on public.saves;
create policy "saves_read_own" on public.saves for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "saves_insert_own" on public.saves;
create policy "saves_insert_own" on public.saves for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "saves_delete_own" on public.saves;
create policy "saves_delete_own" on public.saves for delete to authenticated
  using ((select auth.uid()) = user_id);

-- explications : lecture publique, l'auteur crée, modifie, supprime
drop policy if exists "explanations_read" on public.explanations;
create policy "explanations_read" on public.explanations for select to anon, authenticated using (true);
drop policy if exists "explanations_insert_own" on public.explanations;
create policy "explanations_insert_own" on public.explanations for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "explanations_update_own" on public.explanations;
create policy "explanations_update_own" on public.explanations for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "explanations_delete_own" on public.explanations;
create policy "explanations_delete_own" on public.explanations for delete to authenticated
  using ((select auth.uid()) = user_id);

-- votes : lecture publique ; un utilisateur connecté ajoute et retire les siens, jamais sur sa propre explication
drop policy if exists "explanation_votes_read" on public.explanation_votes;
create policy "explanation_votes_read" on public.explanation_votes for select to anon, authenticated using (true);
drop policy if exists "explanation_votes_insert_own" on public.explanation_votes;
create policy "explanation_votes_insert_own" on public.explanation_votes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      exists (select 1 from public.explanations e
              where e.id = explanation_id and e.kind = 'reponse' and e.user_id <> (select auth.uid()))
      or exists (select 1 from public.catalog_punchlines c where c.id = catalog_id and not c.is_open)
    )
  );
drop policy if exists "explanation_votes_delete_own" on public.explanation_votes;
create policy "explanation_votes_delete_own" on public.explanation_votes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- votes pour une punchline proposée : lecture publique ; chacun ajoute et retire les siens, jamais sur sa punchline ni sur
-- une punchline masquée (la sous-requête passe par punchlines_read)
drop policy if exists "punchline_votes_read" on public.punchline_votes;
create policy "punchline_votes_read" on public.punchline_votes for select to anon, authenticated using (true);
drop policy if exists "punchline_votes_insert_own" on public.punchline_votes;
create policy "punchline_votes_insert_own" on public.punchline_votes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.punchlines p where p.id = punchline_id and p.user_id <> (select auth.uid()))
  );
drop policy if exists "punchline_votes_delete_own" on public.punchline_votes;
create policy "punchline_votes_delete_own" on public.punchline_votes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- signalements : chacun ajoute les siens (jamais sur sa propre punchline) et ne lit que les siens ; aucune suppression
drop policy if exists "punchline_reports_read_own" on public.punchline_reports;
create policy "punchline_reports_read_own" on public.punchline_reports for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "punchline_reports_insert_own" on public.punchline_reports;
create policy "punchline_reports_insert_own" on public.punchline_reports for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.punchlines p where p.id = punchline_id and p.user_id <> (select auth.uid()))
  );

-- edits : lecture publique ; un compte publie et supprime les siens, sans modification après coup
drop policy if exists "edits_read" on public.edits;
create policy "edits_read" on public.edits for select to anon, authenticated using (true);
drop policy if exists "edits_insert_own" on public.edits;
create policy "edits_insert_own" on public.edits for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "edits_delete_own" on public.edits;
create policy "edits_delete_own" on public.edits for delete to authenticated
  using ((select auth.uid()) = user_id);

-- « j'aime » d'un edit : chacun ne lit, n'ajoute et ne retire que les siens (le total est dans edits.likes_count)
drop policy if exists "edit_likes_read_own" on public.edit_likes;
create policy "edit_likes_read_own" on public.edit_likes for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "edit_likes_insert_own" on public.edit_likes;
create policy "edit_likes_insert_own" on public.edit_likes for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "edit_likes_delete_own" on public.edit_likes;
create policy "edit_likes_delete_own" on public.edit_likes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- catalogue : lecture publique, aucune écriture depuis l'API
drop policy if exists "catalog_punchlines_read" on public.catalog_punchlines;
create policy "catalog_punchlines_read" on public.catalog_punchlines for select to anon, authenticated using (true);

-- XP : le propriétaire lit seulement (écriture par award_xp)
drop policy if exists "xp_events_read_own" on public.xp_events;
create policy "xp_events_read_own" on public.xp_events for select to authenticated
  using ((select auth.uid()) = user_id);

-- ───────────────────────── droits par colonne ─────────────────────────
-- La RLS filtre les lignes ; ces droits filtrent les colonnes (xp et likes_count ne sont pas modifiables côté client).
revoke all on public.profiles, public.ratings, public.punchlines, public.saves, public.xp_events,
  public.explanations, public.explanation_votes, public.catalog_punchlines, public.punchline_reports,
  public.punchline_votes, public.edits, public.edit_likes from anon, authenticated;
grant select on public.profiles, public.ratings, public.punchlines to anon, authenticated;

grant update (username, avatar_url, bio) on public.profiles to authenticated;

grant insert (user_id, item_id, item_type, score, review, listened_on) on public.ratings to authenticated;
grant update (score, review, listened_on) on public.ratings to authenticated;
grant delete on public.ratings to authenticated;

grant insert (id, user_id, item_id, title, artist, tag, context, text) on public.punchlines to authenticated;
grant delete on public.punchlines to authenticated;

grant select, delete on public.saves to authenticated;
grant insert (user_id, kind, item_type, item_id) on public.saves to authenticated;

grant select on public.xp_events to authenticated;

grant select on public.explanations, public.explanation_votes, public.catalog_punchlines to anon, authenticated;
grant insert (id, user_id, punchline_id, proposal_id, kind, text, quote) on public.explanations to authenticated;
grant update (text) on public.explanations to authenticated;
grant delete on public.explanations to authenticated;

grant insert (user_id, explanation_id, catalog_id) on public.explanation_votes to authenticated;
grant delete on public.explanation_votes to authenticated;

grant select on public.punchline_votes to anon, authenticated;
grant insert (user_id, punchline_id) on public.punchline_votes to authenticated;
grant delete on public.punchline_votes to authenticated;

grant select on public.punchline_reports to authenticated;
grant insert (user_id, punchline_id) on public.punchline_reports to authenticated;

grant select on public.edits to anon, authenticated;
grant insert (id, user_id, url, title, album_id, track_id, tags, ambiance) on public.edits to authenticated;
grant delete on public.edits to authenticated;
grant select, delete on public.edit_likes to authenticated;
grant insert (user_id, edit_id) on public.edit_likes to authenticated;

-- ═════════════════════════ VOLET SOCIAL : amis, commentaires, « feu », studio partagé, fil ═════════════════════════
-- Règles : une demande d'ami n'est vue que par les deux personnes ; le studio et l'activité ne sont lus que par leur
-- propriétaire et ses amis acceptés ; les commentaires sont publics comme les avis, sauf entre deux personnes dont l'une a
-- bloqué l'autre. Favoris, liste et écoutes restent privés, même pour les amis.

-- `private` n'est pas exposé par l'API : ses fonctions servent aux règles ci-dessous, personne ne peut les appeler d'ailleurs.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

-- ───────────────────────── friendships ─────────────────────────
-- Une ligne par paire de personnes : asker demande, target accepte (status) ou refuse (la ligne est supprimée).
create table if not exists public.friendships (
  id          bigint generated always as identity primary key,
  asker       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target      uuid not null references public.profiles (id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at  timestamptz not null default now(),
  answered_at timestamptz,
  constraint friendships_not_self check (asker <> target)
);
create unique index if not exists friendships_pair on public.friendships (least(asker, target), greatest(asker, target));
create index if not exists friendships_asker_idx on public.friendships (asker);
create index if not exists friendships_target_idx on public.friendships (target);

-- « Bloquer » : l'autre ne peut plus demander, commenter ni réagir chez soi, et ce
-- qu'il avait laissé sous mes avis disparaît. La liste n'est lue que par celui qui bloque (l'autre voit seulement un refus).
create table if not exists public.blocks (
  blocker     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked     uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker, blocked),
  constraint blocks_not_self check (blocker <> blocked)
);
create index if not exists blocks_blocked_idx on public.blocks (blocked);

-- mes amis acceptés
create or replace function private.friend_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case when asker = auth.uid() then target else asker end
  from public.friendships
  where status = 'accepted' and auth.uid() in (asker, target);
$$;
-- l'un de nous deux a-t-il bloqué l'autre ?
create or replace function private.blocked_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks
    where (blocker = auth.uid() and blocked = other) or (blocker = other and blocked = auth.uid())
  );
$$;
-- la note `r` est-elle celle de quelqu'un d'autre, qu'aucun blocage ne sépare de moi ? (avec un avis ou une note)
create or replace function private.can_react(r uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ratings x
    where x.id = r and x.reports_count < 3 and (x.score is not null or x.review is not null)
      and not private.blocked_with(x.user_id)
  );
$$;
-- les personnes qu'un blocage sépare de moi, dans un sens ou dans l'autre : lue une seule fois par requête
create or replace function private.blocked_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case when blocker = auth.uid() then blocked else blocker end
  from public.blocks
  where auth.uid() in (blocker, blocked);
$$;
-- « bloquer », « demander » et « commenter » passent l'un après l'autre pour une même paire de personnes
create or replace function private.lock_pair(a uuid, b uuid)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('duo:' || least(a, b)::text || greatest(a, b)::text, 0));
$$;
revoke execute on function private.friend_ids(), private.blocked_with(uuid), private.can_react(uuid),
  private.blocked_ids(), private.lock_pair(uuid, uuid) from public;
grant execute on function private.friend_ids(), private.blocked_with(uuid), private.can_react(uuid),
  private.blocked_ids() to anon, authenticated;

-- Demandes envoyées, gardées même après un refus : pas plus de 30 par jour, ni deux à la même personne en 7 jours.
create table if not exists private.friend_asks (
  asker   uuid not null references public.profiles (id) on delete cascade,
  target  uuid not null references public.profiles (id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists friend_asks_idx on private.friend_asks (asker, at);
revoke all on private.friend_asks from public, anon, authenticated;

create or replace function public.friendships_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.answered_at := now();
    return new;
  end if;
  -- ce déclencheur passe avant les règles RLS : sans ce contrôle, ses messages diraient qui a demandé qui
  if new.asker is distinct from auth.uid() then
    raise exception 'Demande impossible' using errcode = '42501';
  end if;
  -- une demande à la fois par personne : deux envois simultanés ne passent pas ensemble sous la limite
  perform pg_advisory_xact_lock(hashtextextended('ami:' || new.asker::text, 0));
  perform private.lock_pair(new.asker, new.target);
  if private.blocked_with(new.target) then
    raise exception 'Demande impossible' using errcode = '42501';
  end if;
  if exists (select 1 from private.friend_asks
             where asker = new.asker and target = new.target and at > now() - interval '7 days') then
    raise exception 'Tu as déjà fait une demande à cette personne cette semaine';
  end if;
  if (select count(*) from private.friend_asks where asker = new.asker and at > now() - interval '1 day') >= 30 then
    raise exception 'Limite de 30 demandes par jour atteinte';
  end if;
  delete from private.friend_asks where asker = new.asker and at < now() - interval '30 days';
  insert into private.friend_asks (asker, target) values (new.asker, new.target);
  return new;
end;
$$;
revoke execute on function public.friendships_guard() from public, anon, authenticated;
drop trigger if exists friendships_guard on public.friendships;
create trigger friendships_guard before insert or update on public.friendships
  for each row execute function public.friendships_guard();

-- bloquer quelqu'un met fin à l'amitié ou à la demande, et retire les commentaires et « feu » de chacun sous les
-- avis de l'autre (sinon, on ne les verrait plus et on ne pourrait plus les supprimer, alors que tout le monde les lirait)
create or replace function public.blocks_end_friendship()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_pair(new.blocker, new.blocked);
  delete from public.friendships
  where (asker = new.blocker and target = new.blocked) or (asker = new.blocked and target = new.blocker);
  delete from public.rating_comments c using public.ratings r
  where r.id = c.rating_id and ((r.user_id = new.blocker and c.user_id = new.blocked)
    or (r.user_id = new.blocked and c.user_id = new.blocker));
  delete from public.rating_likes l using public.ratings r
  where r.id = l.rating_id and ((r.user_id = new.blocker and l.user_id = new.blocked)
    or (r.user_id = new.blocked and l.user_id = new.blocker));
  return null;
end;
$$;
revoke execute on function public.blocks_end_friendship() from public, anon, authenticated;
drop trigger if exists blocks_end_friendship on public.blocks;
create trigger blocks_end_friendship after insert on public.blocks
  for each row execute function public.blocks_end_friendship();

-- ───────────────────────── rating_comments, rating_likes ─────────────────────────
-- Commentaires et « feu » sous la note ou l'avis d'un membre. Un commentaire ne se modifie pas : on le supprime.
create table if not exists public.rating_comments (
  id             uuid primary key default gen_random_uuid(),
  rating_id      uuid not null references public.ratings (id) on delete cascade,
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- au moins un caractère qui se voit : ni espaces, ni caractères de largeur nulle seuls
  text           text not null check (char_length(text) <= 400
                   and regexp_replace(text, '[\s\u00AD\u200B-\u200F\u2060\uFEFF]', '', 'g') <> ''),
  reports_count  integer not null default 0 check (reports_count >= 0),
  created_at     timestamptz not null default now()
);
create index if not exists rating_comments_rating_idx on public.rating_comments (rating_id, created_at);
create index if not exists rating_comments_user_idx on public.rating_comments (user_id, created_at);

create table if not exists public.rating_likes (
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  rating_id   uuid not null references public.ratings (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, rating_id)
);
create index if not exists rating_likes_rating_idx on public.rating_likes (rating_id);

-- commentaires envoyés, gardés un jour même s'ils sont supprimés : 6 par minute et 100 par jour
create table if not exists private.comment_log (
  user_id  uuid not null references public.profiles (id) on delete cascade,
  at       timestamptz not null default now()
);
create index if not exists comment_log_idx on private.comment_log (user_id, at);
revoke all on private.comment_log from public, anon, authenticated;

create or replace function public.rating_comments_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  if new.user_id is distinct from auth.uid() then
    raise exception 'Commentaire impossible' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('com:' || new.user_id::text, 0));
  select user_id into owner from public.ratings where id = new.rating_id;
  if owner <> new.user_id then
    perform private.lock_pair(owner, new.user_id);
    if private.blocked_with(owner) then
      raise exception 'Commentaire impossible' using errcode = '42501';
    end if;
  end if;
  delete from private.comment_log where user_id = new.user_id and at < now() - interval '1 day';
  if (select count(*) from private.comment_log
      where user_id = new.user_id and at > now() - interval '1 minute') >= 6 then
    raise exception 'Doucement : attends une minute avant de recommenter';
  end if;
  if (select count(*) from private.comment_log where user_id = new.user_id) >= 100 then
    raise exception 'Limite de 100 commentaires par jour atteinte';
  end if;
  insert into private.comment_log (user_id) values (new.user_id);
  return new;
end;
$$;
revoke execute on function public.rating_comments_limit() from public, anon, authenticated;
drop trigger if exists rating_comments_limit on public.rating_comments;
create trigger rating_comments_limit before insert on public.rating_comments
  for each row execute function public.rating_comments_limit();

create or replace function public.rating_comments_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.ratings set comments_count = comments_count + 1 where id = new.rating_id;
  else
    update public.ratings set comments_count = greatest(0, comments_count - 1) where id = old.rating_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.rating_comments_count() from public, anon, authenticated;
drop trigger if exists rating_comments_count on public.rating_comments;
create trigger rating_comments_count after insert or delete on public.rating_comments
  for each row execute function public.rating_comments_count();

create or replace function public.rating_likes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.ratings set likes_count = likes_count + 1 where id = new.rating_id;
  else
    update public.ratings set likes_count = greatest(0, likes_count - 1) where id = old.rating_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.rating_likes_count() from public, anon, authenticated;
drop trigger if exists rating_likes_count on public.rating_likes;
create trigger rating_likes_count after insert or delete on public.rating_likes
  for each row execute function public.rating_likes_count();

-- ───────────────────────── social_reports ─────────────────────────
-- « Signaler » un avis ou un commentaire, une fois par personne. À 3 signalements il n'est plus visible que par son auteur.
-- Pour modérer : reports_count dans ratings et rating_comments. Rétablir : supprimer les lignes ici, le compteur suit.
create table if not exists public.social_reports (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  rating_id   uuid references public.ratings (id) on delete cascade,
  comment_id  uuid references public.rating_comments (id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint social_reports_one_target check (num_nonnulls(rating_id, comment_id) = 1)
);
create unique index if not exists social_reports_rating_once on public.social_reports (user_id, rating_id) where rating_id is not null;
create unique index if not exists social_reports_comment_once on public.social_reports (user_id, comment_id) where comment_id is not null;
create index if not exists social_reports_rating_idx on public.social_reports (rating_id);
create index if not exists social_reports_comment_idx on public.social_reports (comment_id);

create or replace function public.social_reports_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtextextended('sig:' || new.user_id::text, 0));
    if (select count(*) from public.social_reports
        where user_id = new.user_id and created_at > now() - interval '1 day') > 30 then
      raise exception 'Limite de 30 signalements par jour atteinte';
    end if;
    update public.ratings set reports_count = reports_count + 1 where id = new.rating_id;
    update public.rating_comments set reports_count = reports_count + 1 where id = new.comment_id;
  else
    update public.ratings set reports_count = greatest(0, reports_count - 1) where id = old.rating_id;
    update public.rating_comments set reports_count = greatest(0, reports_count - 1) where id = old.comment_id;
  end if;
  return null;
end;
$$;
revoke execute on function public.social_reports_count() from public, anon, authenticated;
drop trigger if exists social_reports_count on public.social_reports;
create trigger social_reports_count after insert or delete on public.social_reports
  for each row execute function public.social_reports_count();

-- Un avis signalé, supprimé puis republié garde ses signalements : sinon il suffirait de le reposter pour qu'il réapparaisse.
create table if not exists private.reported_ratings (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  item_type  text not null,
  item_id    text not null,
  n          integer not null,
  primary key (user_id, item_type, item_id)
);
revoke all on private.reported_ratings from public, anon, authenticated;
create or replace function public.ratings_keep_reports()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    delete from private.reported_ratings
    where user_id = new.user_id and item_type = new.item_type and item_id = new.item_id
    returning n into new.reports_count;
    new.reports_count := coalesce(new.reports_count, 0);
    return new;
  end if;
  -- (compte en cours de suppression : le profil n'est déjà plus là, rien à garder)
  if old.reports_count > 0 and exists (select 1 from public.profiles where id = old.user_id) then
    insert into private.reported_ratings (user_id, item_type, item_id, n)
    values (old.user_id, old.item_type, old.item_id, old.reports_count)
    on conflict (user_id, item_type, item_id) do update set n = excluded.n;
  end if;
  return old;
end;
$$;
revoke execute on function public.ratings_keep_reports() from public, anon, authenticated;
drop trigger if exists ratings_keep_reports on public.ratings;
create trigger ratings_keep_reports before insert or delete on public.ratings
  for each row execute function public.ratings_keep_reports();

-- ───────────────────────── studios ─────────────────────────
-- Le Disquaire d'un membre : l'ambiance et dix emplacements ('a:<album>', 's:<son>' ou vide). Lu par lui et ses amis.
create table if not exists public.studios (
  user_id     uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  theme       text not null default 'charbon' check (theme in ('charbon', 'neon', 'warm', 'beton')),
  slots       text[] check (slots is null or (array_ndims(slots) = 1 and cardinality(slots) = 10
                and array_to_string(slots, ',', '') ~ '^([as]:[A-Za-z0-9-]{1,60})?(,([as]:[A-Za-z0-9-]{1,60})?){9}$')),
  updated_at  timestamptz not null default now()
);

-- ───────────────────────── activities ─────────────────────────
-- Le fil des amis. Personne n'écrit ici : des déclencheurs le font, une seule ligne par note, par disque exposé et par
-- palier. Une note n'est pas recopiée : la ligne la désigne, elle disparaît avec elle.
create table if not exists public.activities (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('note', 'disque', 'palier')),
  rating_id   uuid references public.ratings (id) on delete cascade,
  item        text,    -- disque exposé : 'a:<album>' ou 's:<son>'
  tier        integer, -- palier : son seuil d'XP
  created_at  timestamptz not null default now(),
  constraint activities_target check (
    (kind = 'note' and rating_id is not null and item is null and tier is null)
    or (kind = 'disque' and item is not null and rating_id is null and tier is null)
    or (kind = 'palier' and tier is not null and rating_id is null and item is null))
);
create unique index if not exists activities_note_once on public.activities (rating_id) where kind = 'note';
create unique index if not exists activities_disque_once on public.activities (user_id, item) where kind = 'disque';
create unique index if not exists activities_palier_once on public.activities (user_id, tier) where kind = 'palier';
create index if not exists activities_user_idx on public.activities (user_id, created_at desc);

-- une note ou un avis qui paraît (pas à chaque correction : on ne remonte pas dans le fil en changeant une virgule)
create or replace function public.ratings_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.score is null and new.review is null then
    delete from public.activities where rating_id = new.id;
  elsif tg_op = 'INSERT' or (old.score is null and old.review is null) or (old.review is null and new.review is not null) then
    insert into public.activities (user_id, kind, rating_id) values (new.user_id, 'note', new.id)
      -- une fois par jour au plus : on ne remonte pas en tête en effaçant puis remettant son avis
      on conflict (rating_id) where kind = 'note' do update set created_at = now()
        where public.activities.created_at < now() - interval '1 day';
  end if;
  return null;
end;
$$;
revoke execute on function public.ratings_activity() from public, anon, authenticated;
drop trigger if exists ratings_activity on public.ratings;
create trigger ratings_activity after insert or update of score, review on public.ratings
  for each row execute function public.ratings_activity();

create or replace function public.studios_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_when = 'BEFORE' then
    new.slots := array_replace(new.slots, '', null);
    new.updated_at := now();
    return new;
  end if;
  delete from public.activities
  where user_id = new.user_id and kind = 'disque' and (new.slots is null or item <> all (array_remove(new.slots, null)));
  insert into public.activities (user_id, kind, item)
    select distinct new.user_id, 'disque', x from unnest(new.slots) x where x is not null
    on conflict (user_id, item) where kind = 'disque' do nothing;
  return null;
end;
$$;
revoke execute on function public.studios_activity() from public, anon, authenticated;
drop trigger if exists studios_touch on public.studios;
create trigger studios_touch before insert or update on public.studios
  for each row execute function public.studios_activity();
drop trigger if exists studios_activity on public.studios;
create trigger studios_activity after insert or update on public.studios
  for each row execute function public.studios_activity();

-- paliers : garder identiques à TIERS (src/store/prestige.js)
create or replace function public.profiles_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.activities (user_id, kind, tier)
    select new.id, 'palier', t from unnest(array[25, 100, 300]) t where old.xp < t and new.xp >= t
    on conflict (user_id, tier) where kind = 'palier' do nothing;
  return null;
end;
$$;
revoke execute on function public.profiles_activity() from public, anon, authenticated;
drop trigger if exists profiles_activity on public.profiles;
create trigger profiles_activity after update of xp on public.profiles
  for each row when (new.xp > old.xp) execute function public.profiles_activity();

-- les notes déjà là entrent dans le fil à leur vraie date (sans effet aux relances suivantes)
insert into public.activities (user_id, kind, rating_id, created_at)
  select user_id, 'note', id, coalesce(reviewed_at, created_at) from public.ratings
  where score is not null or review is not null
  on conflict (rating_id) where kind = 'note' do nothing;

-- ───────────────────────── lists ─────────────────────────
-- Les listes personnelles (« Top 10 rap FR ») : titre, description et jusqu'à 100 albums ('a:<album>') ou sons ('s:<son>')
-- dans l'ordre choisi. Lues par leur auteur et ses amis, personne d'autre. À ne pas confondre avec « Ma liste » (saves).
create table if not exists public.lists (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title        text not null check (char_length(title) <= 60
                 and regexp_replace(title, '[\s\u00AD\u200B-\u200F\u2060\uFEFF]', '', 'g') <> ''),
  description  text not null default '' check (char_length(description) <= 280),
  items        text[] not null default '{}' check (cardinality(items) = 0 or (
                 array_ndims(items) = 1 and cardinality(items) <= 100
                 and array_to_string(items, ',', '?') ~ '^[as]:[A-Za-z0-9-]{1,60}(,[as]:[A-Za-z0-9-]{1,60})*$'
                 and cardinality(string_to_array(array_to_string(items, ',', '?'), ',')) = cardinality(items))),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists lists_user_idx on public.lists (user_id, updated_at desc);

create or replace function public.lists_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    return new;
  end if;
  if new.user_id is distinct from auth.uid() then
    raise exception 'Liste impossible' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('liste:' || new.user_id::text, 0));
  if (select count(*) from public.lists where user_id = new.user_id) >= 50 then
    raise exception 'Limite de 50 listes atteinte';
  end if;
  return new;
end;
$$;
revoke execute on function public.lists_guard() from public, anon, authenticated;
drop trigger if exists lists_guard on public.lists;
create trigger lists_guard before insert or update on public.lists
  for each row execute function public.lists_guard();

-- ───────────────────────── notifications ─────────────────────────
-- Demande d'ami, commentaire ou « feu » reçus. Personne n'écrit ici : des déclencheurs le font. Lues par leur seul
-- destinataire, qui ne peut que les marquer comme lues. Une ligne disparaît avec ce qu'elle annonce ; 200 au plus.
-- Le « feu » dit à l'auteur de la note qui l'a donné (le total seul reste public).
create table if not exists public.notifications (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references public.profiles (id) on delete cascade,  -- le destinataire
  actor_id       uuid not null references public.profiles (id) on delete cascade,  -- celui qui a agi
  kind           text not null check (kind in ('ami', 'com', 'feu')),
  friendship_id  bigint references public.friendships (id) on delete cascade,
  rating_id      uuid references public.ratings (id) on delete cascade,
  comment_id     uuid references public.rating_comments (id) on delete cascade,
  created_at     timestamptz not null default now(),
  read_at        timestamptz,
  constraint notifications_target check (
    (kind = 'ami' and friendship_id is not null and rating_id is null and comment_id is null)
    or (kind = 'com' and rating_id is not null and comment_id is not null and friendship_id is null)
    or (kind = 'feu' and rating_id is not null and comment_id is null and friendship_id is null))
);
create unique index if not exists notifications_feu_once on public.notifications (user_id, actor_id, rating_id)
  where kind = 'feu';
create index if not exists notifications_user_idx on public.notifications (user_id, id desc);
create index if not exists notifications_friendship_idx on public.notifications (friendship_id);
create index if not exists notifications_rating_idx on public.notifications (rating_id);
create index if not exists notifications_comment_idx on public.notifications (comment_id);

create or replace function public.notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  dest uuid;
begin
  if tg_table_name = 'friendships' then
    if tg_op = 'UPDATE' then -- demande acceptée : plus rien à faire
      delete from public.notifications where friendship_id = new.id;
      return null;
    end if;
    dest := new.target;
    insert into public.notifications (user_id, actor_id, kind, friendship_id) values (dest, new.asker, 'ami', new.id);
  elsif tg_table_name = 'rating_comments' then
    select user_id into dest from public.ratings where id = new.rating_id;
    if dest is null or dest = new.user_id then
      return null;
    end if;
    insert into public.notifications (user_id, actor_id, kind, rating_id, comment_id)
      values (dest, new.user_id, 'com', new.rating_id, new.id);
  elsif tg_op = 'DELETE' then -- « feu » retiré avant d'être vu ; déjà lu, on le garde : le redonner ne sonne pas
    delete from public.notifications
    where kind = 'feu' and actor_id = old.user_id and rating_id = old.rating_id and read_at is null;
    return null;
  else
    select user_id into dest from public.ratings where id = new.rating_id;
    if dest is null or dest = new.user_id then
      return null;
    end if;
    insert into public.notifications (user_id, actor_id, kind, rating_id)
      values (dest, new.user_id, 'feu', new.rating_id)
      on conflict (user_id, actor_id, rating_id) where kind = 'feu' do nothing;
  end if;
  delete from public.notifications where user_id = dest and id <=
    (select id from public.notifications where user_id = dest order by id desc offset 200 limit 1);
  return null;
end;
$$;
revoke execute on function public.notify() from public, anon, authenticated;
drop trigger if exists friendships_notify on public.friendships;
create trigger friendships_notify after insert or update of status on public.friendships
  for each row execute function public.notify();
drop trigger if exists rating_comments_notify on public.rating_comments;
create trigger rating_comments_notify after insert on public.rating_comments
  for each row execute function public.notify();
drop trigger if exists rating_likes_notify on public.rating_likes;
create trigger rating_likes_notify after insert or delete on public.rating_likes
  for each row execute function public.notify();

-- la date de lecture est celle du serveur, et une notification lue le reste
create or replace function public.notifications_read()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.read_at := coalesce(old.read_at, now());
  return new;
end;
$$;
drop trigger if exists notifications_read on public.notifications;
create trigger notifications_read before update of read_at on public.notifications
  for each row execute function public.notifications_read();

-- les demandes d'ami déjà en attente entrent dans les notifications (sans effet aux relances suivantes)
insert into public.notifications (user_id, actor_id, kind, friendship_id, created_at)
  select f.target, f.asker, 'ami', f.id, f.created_at from public.friendships f
  where f.status = 'pending' and not exists (select 1 from public.notifications n where n.friendship_id = f.id);

-- ───────────────────────── RLS du volet social ─────────────────────────
alter table public.friendships     enable row level security;
alter table public.blocks          enable row level security;
alter table public.rating_comments enable row level security;
alter table public.rating_likes    enable row level security;
alter table public.social_reports  enable row level security;
alter table public.studios         enable row level security;
alter table public.activities      enable row level security;
alter table public.lists           enable row level security;
alter table public.notifications   enable row level security;
alter table private.friend_asks    enable row level security;
alter table private.comment_log    enable row level security;
alter table private.reported_ratings enable row level security;

-- amis : seules les deux personnes voient la ligne ; on demande en son nom, seul celui qui reçoit accepte, chacun peut y mettre fin
drop policy if exists "friendships_read_own" on public.friendships;
create policy "friendships_read_own" on public.friendships for select to authenticated
  using ((select auth.uid()) in (asker, target));
drop policy if exists "friendships_ask" on public.friendships;
create policy "friendships_ask" on public.friendships for insert to authenticated
  with check ((select auth.uid()) = asker and status = 'pending' and not private.blocked_with(target));
drop policy if exists "friendships_accept" on public.friendships;
create policy "friendships_accept" on public.friendships for update to authenticated
  using ((select auth.uid()) = target and status = 'pending' and not private.blocked_with(asker))
  with check ((select auth.uid()) = target and status = 'accepted');
drop policy if exists "friendships_end" on public.friendships;
create policy "friendships_end" on public.friendships for delete to authenticated
  using ((select auth.uid()) in (asker, target));

drop policy if exists "blocks_own" on public.blocks;
create policy "blocks_own" on public.blocks for all to authenticated
  using ((select auth.uid()) = blocker) with check ((select auth.uid()) = blocker);

-- commentaires : lisibles avec l'avis qu'ils suivent (la sous-requête passe par ratings_read) ; l'auteur du commentaire et
-- celui de l'avis peuvent supprimer
drop policy if exists "rating_comments_read" on public.rating_comments;
create policy "rating_comments_read" on public.rating_comments for select to anon, authenticated
  using ((select auth.uid()) = user_id
    or (reports_count < 3 and exists (select 1 from public.ratings r where r.id = rating_id)
        and user_id not in (select private.blocked_ids())));
drop policy if exists "rating_comments_insert" on public.rating_comments;
create policy "rating_comments_insert" on public.rating_comments for insert to authenticated
  with check ((select auth.uid()) = user_id and private.can_react(rating_id));
drop policy if exists "rating_comments_delete" on public.rating_comments;
create policy "rating_comments_delete" on public.rating_comments for delete to authenticated
  using ((select auth.uid()) = user_id
    or exists (select 1 from public.ratings r where r.id = rating_id and r.user_id = (select auth.uid())));

-- « feu » : chacun ne lit que les siens (le total est dans ratings.likes_count), jamais sous sa propre note
drop policy if exists "rating_likes_read_own" on public.rating_likes;
create policy "rating_likes_read_own" on public.rating_likes for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "rating_likes_insert" on public.rating_likes;
create policy "rating_likes_insert" on public.rating_likes for insert to authenticated
  with check ((select auth.uid()) = user_id and private.can_react(rating_id)
    and not exists (select 1 from public.ratings r where r.id = rating_id and r.user_id = (select auth.uid())));
drop policy if exists "rating_likes_delete" on public.rating_likes;
create policy "rating_likes_delete" on public.rating_likes for delete to authenticated
  using ((select auth.uid()) = user_id);

-- signalements : les siens, jamais contre soi-même, sur un avis écrit ou un commentaire visible ; pas de retrait
drop policy if exists "social_reports_read_own" on public.social_reports;
create policy "social_reports_read_own" on public.social_reports for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "social_reports_insert" on public.social_reports;
create policy "social_reports_insert" on public.social_reports for insert to authenticated
  with check ((select auth.uid()) = user_id and (
    exists (select 1 from public.ratings r
            where r.id = rating_id and r.review is not null and r.user_id <> (select auth.uid()))
    or exists (select 1 from public.rating_comments c where c.id = comment_id and c.user_id <> (select auth.uid()))));

drop policy if exists "studios_read_friends" on public.studios;
create policy "studios_read_friends" on public.studios for select to authenticated
  using ((select auth.uid()) = user_id or user_id in (select private.friend_ids()));
drop policy if exists "studios_insert_own" on public.studios;
create policy "studios_insert_own" on public.studios for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "studios_update_own" on public.studios;
create policy "studios_update_own" on public.studios for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "activities_read_friends" on public.activities;
create policy "activities_read_friends" on public.activities for select to authenticated
  using ((select auth.uid()) = user_id or user_id in (select private.friend_ids()));

-- listes : leur auteur et ses amis les lisent ; lui seul les écrit
drop policy if exists "lists_read_friends" on public.lists;
create policy "lists_read_friends" on public.lists for select to authenticated
  using ((select auth.uid()) = user_id or user_id in (select private.friend_ids()));
drop policy if exists "lists_insert_own" on public.lists;
create policy "lists_insert_own" on public.lists for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "lists_update_own" on public.lists;
create policy "lists_update_own" on public.lists for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "lists_delete_own" on public.lists;
create policy "lists_delete_own" on public.lists for delete to authenticated
  using ((select auth.uid()) = user_id);

-- notifications : les miennes seulement, sans les membres bloqués ni un commentaire que je ne peux plus lire
drop policy if exists "notifications_read_own" on public.notifications;
create policy "notifications_read_own" on public.notifications for select to authenticated
  using ((select auth.uid()) = user_id and actor_id not in (select private.blocked_ids())
    and (comment_id is null or exists (select 1 from public.rating_comments c where c.id = comment_id)));
drop policy if exists "notifications_mark_own" on public.notifications;
create policy "notifications_mark_own" on public.notifications for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- droits par colonne : rien de plus que ce que l'app écrit
revoke all on public.friendships, public.blocks, public.rating_comments, public.rating_likes, public.social_reports,
  public.studios, public.activities, public.lists, public.notifications from anon, authenticated;
grant select, delete on public.friendships to authenticated;
grant insert (asker, target) on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;
grant select, delete on public.blocks to authenticated;
grant insert (blocker, blocked) on public.blocks to authenticated;
grant select on public.rating_comments to anon, authenticated;
grant insert (id, rating_id, user_id, text) on public.rating_comments to authenticated;
grant delete on public.rating_comments to authenticated;
grant select, delete on public.rating_likes to authenticated;
grant insert (user_id, rating_id) on public.rating_likes to authenticated;
grant select on public.social_reports to authenticated;
grant insert (user_id, rating_id, comment_id) on public.social_reports to authenticated;
grant select on public.studios to authenticated;
grant insert (user_id, theme, slots) on public.studios to authenticated;
grant update (theme, slots) on public.studios to authenticated;
grant select on public.activities to authenticated;
grant select, delete on public.lists to authenticated;
grant insert (user_id, title, description, items) on public.lists to authenticated;
grant update (title, description, items) on public.lists to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- l'API relit la liste des tables tout de suite
notify pgrst, 'reload schema';

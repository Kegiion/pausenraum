-- Pausenraum: einmal im Supabase-Dashboard unter "SQL Editor" ausführen.
-- Legt die Tabelle für die ewige Bestenliste an. Die Live-Räume brauchen keine Tabelle,
-- sie laufen über Supabase Realtime (Broadcast + Presence).

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  game text not null check (game in ('reaktion', 'tippen', 'kabel', 'flieger', 'minen', 'geo')),
  name text not null check (char_length(name) between 1 and 20),
  value real not null check (value > 0 and value < 100000),
  created_at timestamptz not null default now()
);

create index if not exists scores_game_value on public.scores (game, value);

-- Zugriff mit dem öffentlichen Schlüssel: alle dürfen lesen und neue Einträge anlegen,
-- niemand darf ändern oder löschen (das geht nur im Dashboard).
alter table public.scores enable row level security;

drop policy if exists "scores lesen" on public.scores;
create policy "scores lesen" on public.scores for select to anon, authenticated using (true);

drop policy if exists "scores eintragen" on public.scores;
create policy "scores eintragen" on public.scores for insert to anon, authenticated with check (true);

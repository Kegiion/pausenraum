-- Nur nötig, wenn setup.sql schon vor dem Spiel "Wo bin ich?" ausgeführt wurde:
-- erlaubt Bestenlisten-Einträge für das neue Spiel "geo".
alter table public.scores drop constraint if exists scores_game_check;
alter table public.scores add constraint scores_game_check
  check (game in ('reaktion', 'tippen', 'kabel', 'flieger', 'minen', 'geo'));

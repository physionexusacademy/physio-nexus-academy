-- Adds the Neuro Clinic game to the existing arcade leaderboard.
alter table public.pna_game_scores drop constraint if exists pna_game_scores_game_check;
alter table public.pna_game_scores add constraint pna_game_scores_game_check check (game in ('nerve-runner','reflex-hammer','boss-battle','neuro-clinic'));

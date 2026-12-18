-- Adds Dermatome Dash, Fracture Fast-Lane and Red Flag Rush to the arcade leaderboard.
alter table public.pna_game_scores drop constraint if exists pna_game_scores_game_check;
alter table public.pna_game_scores add constraint pna_game_scores_game_check check (game in ('nerve-runner','reflex-hammer','boss-battle','neuro-clinic','muscle-snap','special-test','clinic-tycoon','chain-reaction','dermatome-dash','fracture-lane','red-flag-rush'));

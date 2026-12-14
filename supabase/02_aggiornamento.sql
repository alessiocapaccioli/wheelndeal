-- =====================================================================
-- FANTACICLISMO MANAGERIALE - Aggiornamento 02
-- Da eseguire una sola volta in Supabase: SQL Editor -> New query -> Run
-- =====================================================================

-- 1) Il primo utente che si registra diventa amministratore del sito
--    (gestisce corridori, calendario e risultati delle corse)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, is_admin)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    not exists (select 1 from public.profiles where is_admin)
  );
  return new;
end $$;

-- 2) Stagione in cui un contratto è stato tagliato
alter table public.contracts add column if not exists cut_season int;

-- 3) Calendario WorldTour 2026 (fonte: Fantacycling)
insert into public.races (season, name, country, category, start_date, is_stage_race) values
  (2026, 'Santos Tour Down Under', 'AU', '4', '2026-01-20', true),
  (2026, 'Cadel Evans Great Ocean Road Race', 'AU', '5', '2026-02-01', false),
  (2026, 'UAE Tour', 'AE', '4', '2026-02-16', true),
  (2026, 'Omloop Nieuwsblad', 'BE', '5', '2026-02-28', false),
  (2026, 'Strade Bianche', 'IT', '3', '2026-03-07', false),
  (2026, 'Parigi-Nizza', 'FR', '3', '2026-03-08', true),
  (2026, 'Tirreno-Adriatico', 'IT', '3', '2026-03-09', true),
  (2026, 'Milano-Sanremo', 'IT', '2.5', '2026-03-21', false),
  (2026, 'Volta a Catalunya', 'ES', '4', '2026-03-23', true),
  (2026, 'Ronde van Brugge', 'BE', '5', '2026-03-25', false),
  (2026, 'E3 Saxo Classic', 'BE', '4', '2026-03-27', false),
  (2026, 'Gand-Wevelgem', 'BE', '3', '2026-03-29', false),
  (2026, 'Dwars door Vlaanderen', 'BE', '5', '2026-04-01', false),
  (2026, 'Giro delle Fiandre', 'BE', '2.5', '2026-04-05', false),
  (2026, 'Itzulia Basque Country', 'ES', '3', '2026-04-06', true),
  (2026, 'Parigi-Roubaix', 'FR', '2.5', '2026-04-12', false),
  (2026, 'Amstel Gold Race', 'NL', '3', '2026-04-19', false),
  (2026, 'Freccia Vallone', 'BE', '3', '2026-04-22', false),
  (2026, 'Liegi-Bastogne-Liegi', 'BE', '2.5', '2026-04-26', false),
  (2026, 'Tour de Romandie', 'CH', '4', '2026-04-28', true),
  (2026, 'Eschborn-Frankfurt', 'DE', '5', '2026-05-01', false),
  (2026, 'Giro d''Italia', 'IT', '2', '2026-05-08', true),
  (2026, 'Tour Auvergne-Rhone-Alpes', 'FR', '3', '2026-06-07', true),
  (2026, 'Copenhagen Sprint', 'DK', '5', '2026-06-14', false),
  (2026, 'Tour de Suisse', 'CH', '3', '2026-06-17', true),
  (2026, 'Tour de France', 'FR', '1', '2026-07-04', true),
  (2026, 'Clasica San Sebastian', 'ES', '4', '2026-08-01', false),
  (2026, 'Tour de Pologne', 'PL', '5', '2026-08-03', true),
  (2026, 'ADAC Cyclassics', 'DE', '5', '2026-08-16', false),
  (2026, 'Renewi Tour', 'BE', '4', '2026-08-19', true),
  (2026, 'Vuelta a Espana', 'ES', '2', '2026-08-22', true),
  (2026, 'Bretagne Classic', 'FR', '4', '2026-08-30', false),
  (2026, 'GP de Quebec', 'CA', '3', '2026-09-11', false),
  (2026, 'GP de Montreal', 'CA', '3', '2026-09-13', false),
  (2026, 'Mondiali - cronometro', 'CA', '5', '2026-09-20', false),
  (2026, 'Mondiali - in linea', 'CA', '2.5', '2026-09-27', false),
  (2026, 'Europei - in linea', 'SI', '5', '2026-10-04', false),
  (2026, 'Il Lombardia', 'IT', '2.5', '2026-10-10', false),
  (2026, 'Tour of Guangxi', 'CN', '5', '2026-10-13', true)
on conflict (season, name) do nothing;

-- 4) Le corse di un giorno hanno una sola "tappa"
insert into public.stages (race_id, number, stage_date, kind)
select id, 1, start_date, case when name ilike '%cronometro%' then 'itt' else 'road' end
from public.races
where not is_stage_race
on conflict (race_id, number) do nothing;

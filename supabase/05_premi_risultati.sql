-- Wheel 'n' Deal · regolamento 1.2: premi per vittorie e podi
-- Da eseguire una volta in Supabase → SQL Editor.

-- 2° e 3° della classifica generale (servono per il podio dei Grandi Giri)
alter table public.race_results add column if not exists gc_second_id bigint references public.riders(id);
alter table public.race_results add column if not exists gc_third_id  bigint references public.riders(id);

-- nuovo tipo di movimento: premio per i risultati dei corridori schierati
alter table public.ledger drop constraint if exists ledger_kind_check;
alter table public.ledger add constraint ledger_kind_check check (kind in (
  'cassa_iniziale','stipendi','gestione','taglio','stagista',
  'premio_corsa','premio_risultato','bonus_nazionale','bonus_speciale_nazionale',
  'bonus_tecnico','bonus_maglia','sponsor_principale','sponsor_tecnico',
  'sponsor_nazionale','rettifica'));

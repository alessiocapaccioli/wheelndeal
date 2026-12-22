-- Wheel 'n' Deal · regolamento 1.2
-- Premi per vittorie e podi, rescissione consensuale dei contratti.
-- Da eseguire una volta in Supabase → SQL Editor (si può rieseguire senza danni).

-- 2° e 3° della classifica generale (servono per il podio dei Grandi Giri)
alter table public.race_results add column if not exists gc_second_id bigint references public.riders(id);
alter table public.race_results add column if not exists gc_third_id  bigint references public.riders(id);

-- nuovi tipi di movimento: premio per i risultati, indennizzo di una rescissione consensuale
alter table public.ledger drop constraint if exists ledger_kind_check;
alter table public.ledger add constraint ledger_kind_check check (kind in (
  'cassa_iniziale','stipendi','gestione','taglio','stagista',
  'premio_corsa','premio_risultato','bonus_nazionale','bonus_speciale_nazionale',
  'bonus_tecnico','bonus_maglia','sponsor_principale','sponsor_tecnico',
  'sponsor_nazionale','indennizzo','rettifica'));

-- rescissione consensuale: il vecchio contratto si chiude ("released") e si ricorda la squadra che ha preso il corridore
alter table public.contracts drop constraint if exists contracts_status_check;
alter table public.contracts add constraint contracts_status_check check (status in ('active','cut','expired','released'));
alter table public.contracts add column if not exists released_to uuid references public.teams(id) on delete set null;

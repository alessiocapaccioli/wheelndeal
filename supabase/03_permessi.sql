-- =====================================================================
-- WHEEL & DEAL - Aggiornamento 03: permessi di base per gli utenti collegati
-- Da eseguire una sola volta in Supabase: SQL Editor -> New query -> Run
--
-- Dà agli utenti che hanno fatto login il permesso di usare le tabelle.
-- Chi vede e modifica cosa resta deciso dalle regole di sicurezza (RLS)
-- già create nel file 01: ognuno vede solo le proprie leghe e solo il
-- commissario modifica.
-- =====================================================================

grant usage on schema public to authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

-- vale anche per tabelle e funzioni che aggiungeremo in futuro
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public grant execute on functions to authenticated;

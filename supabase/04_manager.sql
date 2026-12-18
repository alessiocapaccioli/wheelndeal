-- =====================================================================
-- WHEEL AND DEAL - Aggiornamento 04: i manager gestiscono la propria squadra
-- Da eseguire una sola volta in Supabase: SQL Editor -> New query -> Run
--
-- Il commissario apre e chiude due "finestre":
--   * squadre: i manager possono creare la propria squadra e cambiare
--     affiliazione, sponsor principale e sponsor tecnico
--   * mercato: i manager possono aggiungere e tagliare corridori della
--     propria squadra (la finestra indica inizio, giro, tour o vuelta)
-- Nome e colori della squadra il manager li può cambiare sempre.
-- Il commissario può fare tutto, sempre.
-- =====================================================================

alter table public.leagues add column if not exists team_edit_open boolean not null default false;
alter table public.leagues add column if not exists market_open    boolean not null default false;
alter table public.leagues add column if not exists market_window  text    not null default 'inizio'
  check (market_window in ('inizio','giro','tour','vuelta'));

-- ---------------------------------------------------------------------
-- Squadre
-- ---------------------------------------------------------------------
create policy "manager crea la sua squadra" on public.teams for insert to authenticated
  with check (manager_id = auth.uid() and public.is_member(league_id));
create policy "manager modifica la sua squadra" on public.teams for update to authenticated
  using (manager_id = auth.uid()) with check (manager_id = auth.uid());

create or replace function public.guard_team()
returns trigger language plpgsql security definer set search_path = public as $$
declare lg leagues%rowtype;
begin
  if public.is_commissioner(new.league_id) then return new; end if;
  select * into lg from leagues where id = new.league_id;
  if tg_op = 'INSERT' then
    if not lg.team_edit_open then raise exception 'La finestra per creare e modificare le squadre è chiusa: chiedi al commissario di aprirla.'; end if;
    if exists (select 1 from teams where league_id = new.league_id and manager_id = auth.uid()) then
      raise exception 'Hai già una squadra in questa lega.';
    end if;
    new.sponsor_goal_met := null;
    return new;
  end if;
  -- UPDATE
  if new.league_id <> old.league_id or new.manager_id is distinct from old.manager_id
     or new.sponsor_goal_met is distinct from old.sponsor_goal_met then
    raise exception 'Questi dati della squadra li può cambiare solo il commissario.';
  end if;
  if not lg.team_edit_open and (
       new.country is distinct from old.country or new.sponsor_offer is distinct from old.sponsor_offer
    or new.sponsor_brand is distinct from old.sponsor_brand or new.tech_brand is distinct from old.tech_brand
    or new.tech_specialty is distinct from old.tech_specialty) then
    raise exception 'Affiliazione e sponsor si possono cambiare solo quando il commissario apre la finestra squadre.';
  end if;
  return new;
end $$;

drop trigger if exists guard_team on public.teams;
create trigger guard_team before insert or update on public.teams
  for each row execute function public.guard_team();

-- ---------------------------------------------------------------------
-- Contratti
-- ---------------------------------------------------------------------
create or replace function public.owns_team(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from teams where id = t and manager_id = auth.uid());
$$;
grant execute on function public.owns_team(uuid) to authenticated;

create policy "manager aggiunge corridori" on public.contracts for insert to authenticated
  with check (public.owns_team(team_id));
create policy "manager taglia corridori" on public.contracts for update to authenticated
  using (public.owns_team(team_id)) with check (public.owns_team(team_id));

create or replace function public.guard_contract()
returns trigger language plpgsql security definer set search_path = public as $$
declare lg leagues%rowtype; tagli int; maxt int;
begin
  if public.is_commissioner(new.league_id) then return new; end if;
  select * into lg from leagues where id = new.league_id;
  if not lg.market_open then raise exception 'Il mercato è chiuso: chiedi al commissario di aprire la finestra.'; end if;
  if tg_op = 'INSERT' then
    new.start_season   := lg.season;
    new.joined_window  := lg.market_window;
    new.salary_current := new.salary_initial;
    new.status         := 'active';
    new.cut_season     := null;
    new.cut_window     := null;
    new.is_stagiaire   := false;
    if new.is_neopro then new.years := 2; end if;
    if new.salary_initial < coalesce((lg.settings->>'stipendio_minimo')::numeric, 1) then
      raise exception 'Lo stipendio è sotto il minimo.';
    end if;
    return new;
  end if;
  -- UPDATE: un manager può solo tagliare un corridore attivo
  if old.status <> 'active' or new.status <> 'cut'
     or new.team_id <> old.team_id or new.rider_id <> old.rider_id
     or new.salary_initial <> old.salary_initial or new.salary_current <> old.salary_current
     or new.start_season <> old.start_season or new.years <> old.years
     or new.is_neopro <> old.is_neopro or new.is_stagiaire <> old.is_stagiaire then
    raise exception 'Puoi solo tagliare i corridori della tua squadra.';
  end if;
  maxt := coalesce((lg.settings->>'tagli_max_stagione')::int, 3);
  select count(*) into tagli from contracts
   where team_id = new.team_id and status = 'cut' and cut_season = lg.season;
  if tagli >= maxt then raise exception 'Hai già fatto % tagli in questa stagione (massimo %).', tagli, maxt; end if;
  new.cut_season := lg.season;
  new.cut_window := case when lg.market_window = 'inizio' then 'giro' else lg.market_window end;
  return new;
end $$;

drop trigger if exists guard_contract on public.contracts;
create trigger guard_contract before insert or update on public.contracts
  for each row execute function public.guard_contract();

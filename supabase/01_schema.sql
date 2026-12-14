-- =====================================================================
-- FANTACICLISMO MANAGERIALE - Schema database (fase 1)
-- Da eseguire una sola volta in Supabase: SQL Editor -> New query -> Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- PROFILI UTENTE (uno per ogni account che fa login)
-- ---------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null default '',
  is_admin      boolean not null default false,   -- amministratore del sito: gestisce corridori e calendario
  created_at    timestamptz not null default now()
);

-- crea automaticamente il profilo quando un utente si registra
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- DATI COMUNI A TUTTE LE LEGHE: corridori, corse, tappe, risultati
-- ---------------------------------------------------------------------
create table public.riders (
  id            bigint generated always as identity primary key,
  name          text not null,
  nationality   text,                 -- codice ISO a 2 lettere (IT, FR, BE, ES, CH, ...)
  birth_date    date,
  pro_team      text,                 -- squadra reale
  fc_price      numeric,              -- quotazione Fantacycling (informativa)
  first_pro_season int,               -- per riconoscere i neopro
  unique (name, birth_date)
);

create table public.races (
  id            bigint generated always as identity primary key,
  season        int  not null,
  name          text not null,
  category      text not null check (category in ('1','2','2.5','3','4','5')),
  country       text not null,        -- codice ISO a 2 lettere della nazione della corsa
  start_date    date not null,
  is_stage_race boolean not null default false,
  unique (season, name)
);

create table public.stages (
  id            bigint generated always as identity primary key,
  race_id       bigint not null references public.races(id) on delete cascade,
  number        int not null,         -- 0 = prologo; per le corse di un giorno: 1
  stage_date    date,
  kind          text not null default 'road' check (kind in ('road','itt','ttt')),
  winner_id     bigint references public.riders(id),
  unique (race_id, number)
);

-- risultati finali delle corse a tappe (maglie)
create table public.race_results (
  race_id         bigint primary key references public.races(id) on delete cascade,
  gc_winner_id    bigint references public.riders(id),   -- classifica generale
  kom_winner_id   bigint references public.riders(id),   -- classifica scalatori
  points_winner_id bigint references public.riders(id)   -- classifica a punti
);

-- giorni in maglia di leader della classifica generale
create table public.leader_days (
  stage_id      bigint not null references public.stages(id) on delete cascade,
  rider_id      bigint not null references public.riders(id),
  primary key (stage_id)
);

-- ---------------------------------------------------------------------
-- LEGHE
-- ---------------------------------------------------------------------
create table public.leagues (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  season        int  not null,
  owner_id      uuid not null references public.profiles(id),
  invite_code   text not null unique default substr(md5(random()::text), 1, 8),
  -- tutte le regole economiche: si possono cambiare lega per lega
  settings      jsonb not null default '{
    "cassa_iniziale": 500,
    "stipendio_minimo": 1,
    "gestione_base": 45,
    "rosa_min": 27, "rosa_max": 28, "rosa_max_neopro": 30, "under25_min": 3,
    "corridori_schierati": 9,
    "tagli_max_stagione": 3,
    "taglio_quota_anni_successivi": 0.5,
    "pro_rata_finestre": {"giro": 0.7, "tour": 0.5, "vuelta": 0.3},
    "adeguamento": {"top10": 0.20, "top30": 0.10, "cap_totale": 0.30},
    "rinnovo": {"top10": 0.60, "top30": 0.30, "top60": 0.10, "resto": -0.10, "sconto_neopro": 0.20},
    "montepremi": {"1": 100, "2": 85, "2.5": 35, "3": 22, "4": 16, "5": 11},
    "ripartizione": {
      "6": [32,23,17,13,9,6],
      "7": [30,22,16,12,9,7,4],
      "8": [28,20,15,12,9,7,5,4]
    },
    "bonus_maglia_leader": {"grande_giro": 2, "altre": 1},
    "nazioni": {
      "IT": {"coeff": 1.15, "fisso": 22, "bonus_vittoria": 5, "corse_casa_paese": "IT", "speciale": {"tipo": "gc", "gara": "Giro d''Italia", "cr": 35}},
      "FR": {"coeff": 1.15, "fisso": 22, "bonus_vittoria": 5, "corse_casa_paese": "FR", "speciale": {"tipo": "gc", "gara": "Tour de France", "cr": 35}},
      "BE": {"coeff": 1.05, "fisso": 17, "bonus_vittoria": 4, "corse_casa_paese": "BE", "speciale": {"tipo": "vittoria", "gare": ["Ronde van Vlaanderen", "Liège-Bastogne-Liège"], "cr": 22}},
      "ES": {"coeff": 1.00, "fisso": 14, "bonus_vittoria": 4, "corse_casa_paese": "ES", "speciale": {"tipo": "gc", "gara": "La Vuelta", "cr": 35}},
      "CH": {"coeff": 1.00, "fisso": 20, "bonus_vittoria": 5, "corse_casa_paese": "CH", "speciale": {"tipo": "gc_una_di", "gare": ["Tour de Romandie", "Tour de Suisse"], "cr": 28}},
      "XX": {"coeff": 0.90, "fisso": 28, "bonus_vittoria": 0, "corse_casa_paese": null, "speciale": null}
    },
    "sponsor_principale": {
      "prudente":    {"fisso": 250, "bonus": 0},
      "equilibrata": {"fisso": 210, "bonus": 70,  "obiettivo": "almeno 5 vittorie WorldTour"},
      "ambiziosa":   {"fisso": 165, "bonus": 155, "obiettivo": "podio finale in un Grande Giro o vittoria in una Cat. 2.5"}
    },
    "sponsor_tecnico": {
      "fisso": 35,
      "salita":    {"grande_giro": 10, "altre": 4},
      "volata":    {"grande_giro": 10, "altre": 4},
      "crono":     3,
      "classiche": 3
    }
  }'::jsonb,
  created_at    timestamptz not null default now()
);

create table public.league_members (
  league_id     uuid not null references public.leagues(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  role          text not null default 'manager' check (role in ('commissioner','manager')),
  primary key (league_id, user_id)
);

-- ---------------------------------------------------------------------
-- SQUADRE, CONTRATTI, FORMAZIONI, MOVIMENTI DI CASSA
-- ---------------------------------------------------------------------
create table public.teams (
  id              uuid primary key default gen_random_uuid(),
  league_id       uuid not null references public.leagues(id) on delete cascade,
  manager_id      uuid references public.profiles(id),
  name            text not null,
  country         text not null check (country in ('IT','FR','BE','ES','CH','XX')),
  sponsor_offer   text not null check (sponsor_offer in ('prudente','equilibrata','ambiziosa')),
  sponsor_brand   text,
  sponsor_goal_met boolean,           -- deciso dal commissario a fine stagione
  tech_brand      text,
  tech_specialty  text check (tech_specialty in ('salita','volata','crono','classiche')),
  colors          jsonb default '{"primary":"#1E3A8A","secondary":"#FFFFFF"}'::jsonb,
  unique (league_id, name),
  unique (league_id, sponsor_brand),
  unique (league_id, tech_brand)
);

create table public.contracts (
  id              uuid primary key default gen_random_uuid(),
  league_id       uuid not null references public.leagues(id) on delete cascade,
  team_id         uuid not null references public.teams(id) on delete cascade,
  rider_id        bigint not null references public.riders(id),
  salary_initial  numeric not null check (salary_initial >= 0),
  salary_current  numeric not null check (salary_current >= 0),
  start_season    int not null,
  years           int not null check (years between 1 and 3),
  is_neopro       boolean not null default false,
  is_stagiaire    boolean not null default false,
  joined_window   text check (joined_window in ('inizio','giro','tour','vuelta')) default 'inizio',
  status          text not null default 'active' check (status in ('active','cut','expired')),
  cut_window      text check (cut_window in ('giro','tour','vuelta')),
  created_at      timestamptz not null default now()
);
-- un corridore può avere un solo contratto attivo per lega
create unique index one_active_contract on public.contracts (league_id, rider_id) where status = 'active';

-- formazione schierata e punti Fantacycling inseriti a mano
create table public.lineup_entries (
  league_id     uuid not null references public.leagues(id) on delete cascade,
  race_id       bigint not null references public.races(id),
  team_id       uuid not null references public.teams(id) on delete cascade,
  rider_id      bigint not null references public.riders(id),
  points        numeric not null default 0,
  primary key (league_id, race_id, rider_id)
);

-- registro di tutti i movimenti: la cassa di una squadra è la somma dei movimenti
create table public.ledger (
  id            bigint generated always as identity primary key,
  league_id     uuid not null references public.leagues(id) on delete cascade,
  team_id       uuid not null references public.teams(id) on delete cascade,
  season        int not null,
  kind          text not null check (kind in (
                  'cassa_iniziale','stipendi','gestione','taglio','stagista',
                  'premio_corsa','bonus_nazionale','bonus_speciale_nazionale',
                  'bonus_tecnico','bonus_maglia','sponsor_principale','sponsor_tecnico',
                  'sponsor_nazionale','rettifica')),
  amount        numeric not null,      -- positivo = entrata, negativo = uscita
  race_id       bigint references public.races(id),
  note          text,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- VISTE DI COMODO
-- ---------------------------------------------------------------------
create view public.team_cash with (security_invoker = true) as
  select t.league_id, t.id as team_id, t.name, l.season,
         coalesce(sum(g.amount), 0) as cassa
  from public.teams t
  join public.leagues l on l.id = t.league_id
  left join public.ledger g on g.team_id = t.id
  group by t.league_id, t.id, t.name, l.season;

create view public.team_points with (security_invoker = true) as
  select e.league_id, e.team_id, sum(e.points) as punti
  from public.lineup_entries e
  group by e.league_id, e.team_id;

-- ---------------------------------------------------------------------
-- SICUREZZA (Row Level Security): ognuno vede solo le proprie leghe
-- ---------------------------------------------------------------------
create or replace function public.is_member(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_members where league_id = l and user_id = auth.uid());
$$;

create or replace function public.is_commissioner(l uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from league_members where league_id = l and user_id = auth.uid() and role = 'commissioner');
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

alter table public.profiles        enable row level security;
alter table public.riders          enable row level security;
alter table public.races           enable row level security;
alter table public.stages          enable row level security;
alter table public.race_results    enable row level security;
alter table public.leader_days     enable row level security;
alter table public.leagues         enable row level security;
alter table public.league_members  enable row level security;
alter table public.teams           enable row level security;
alter table public.contracts       enable row level security;
alter table public.lineup_entries  enable row level security;
alter table public.ledger          enable row level security;

-- profili: ognuno legge tutti i nomi, modifica solo il proprio
create policy "profili leggibili"  on public.profiles for select to authenticated using (true);
create policy "profilo proprio"    on public.profiles for update to authenticated using (id = auth.uid());

-- dati comuni: tutti gli utenti loggati leggono, solo l'amministratore scrive
create policy "lettura" on public.riders       for select to authenticated using (true);
create policy "lettura" on public.races        for select to authenticated using (true);
create policy "lettura" on public.stages       for select to authenticated using (true);
create policy "lettura" on public.race_results for select to authenticated using (true);
create policy "lettura" on public.leader_days  for select to authenticated using (true);
create policy "admin"   on public.riders       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin"   on public.races        for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin"   on public.stages       for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin"   on public.race_results for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin"   on public.leader_days  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- leghe: i membri leggono; chiunque loggato può crearne una (diventandone proprietario); il commissario modifica
create policy "membri leggono"     on public.leagues for select to authenticated using (public.is_member(id) or owner_id = auth.uid());
create policy "crea lega"          on public.leagues for insert to authenticated with check (owner_id = auth.uid());
create policy "commissario"        on public.leagues for update to authenticated using (public.is_commissioner(id));
create policy "proprietario elimina" on public.leagues for delete to authenticated using (owner_id = auth.uid());

create policy "membri leggono"     on public.league_members for select to authenticated using (public.is_member(league_id));
create policy "commissario"        on public.league_members for all to authenticated using (public.is_commissioner(league_id)) with check (public.is_commissioner(league_id));

-- squadre, contratti, formazioni, cassa: i membri leggono, il commissario scrive
create policy "membri leggono" on public.teams          for select to authenticated using (public.is_member(league_id));
create policy "membri leggono" on public.contracts      for select to authenticated using (public.is_member(league_id));
create policy "membri leggono" on public.lineup_entries for select to authenticated using (public.is_member(league_id));
create policy "membri leggono" on public.ledger         for select to authenticated using (public.is_member(league_id));
create policy "commissario"    on public.teams          for all to authenticated using (public.is_commissioner(league_id)) with check (public.is_commissioner(league_id));
create policy "commissario"    on public.contracts      for all to authenticated using (public.is_commissioner(league_id)) with check (public.is_commissioner(league_id));
create policy "commissario"    on public.lineup_entries for all to authenticated using (public.is_commissioner(league_id)) with check (public.is_commissioner(league_id));
create policy "commissario"    on public.ledger         for all to authenticated using (public.is_commissioner(league_id)) with check (public.is_commissioner(league_id));

-- quando si crea una lega, il creatore diventa automaticamente commissario
create or replace function public.handle_new_league()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into league_members (league_id, user_id, role) values (new.id, new.owner_id, 'commissioner');
  return new;
end $$;

create trigger on_league_created
  after insert on public.leagues
  for each row execute function public.handle_new_league();

-- entrare in una lega con il codice invito
create or replace function public.join_league(code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare l uuid;
begin
  select id into l from leagues where invite_code = code;
  if l is null then raise exception 'Codice invito non valido'; end if;
  insert into league_members (league_id, user_id, role) values (l, auth.uid(), 'manager')
  on conflict do nothing;
  return l;
end $$;
grant execute on function public.join_league(text) to authenticated;

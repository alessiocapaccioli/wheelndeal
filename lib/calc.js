// Motore di calcolo del regolamento: premi, bonus, stipendi, chiusura stagione.
// Solo funzioni pure (nessun accesso al database), così si possono testare.

const round2 = (x) => Math.round(x * 100) / 100;

// Divide un montepremi intero secondo delle percentuali, senza perdere crediti
// (metodo dei resti più alti). Restituisce interi la cui somma è esattamente m.
export function allocInt(m, perc) {
  const raw = perc.map((p) => (m * p) / 100);
  const fl = raw.map(Math.floor);
  let rem = m - fl.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => [x - fl[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; k < rem; k++) fl[order[k][1]] += 1;
  return fl;
}

// Percentuali per n squadre: dalle impostazioni, oppure decrescenti (n, n-1, ..., 1).
export function splitFor(n, settings) {
  const s = settings.ripartizione?.[String(n)];
  if (s && s.length === n) return s;
  const w = Array.from({ length: n }, (_, i) => n - i);
  const tot = w.reduce((a, b) => a + b, 0);
  const perc = w.map((x) => (x * 100) / tot);
  return perc;
}

// ranking: [{team_id, points}] di tutte le squadre della lega.
// In caso di parità le squadre si dividono in parti uguali i premi delle posizioni occupate.
export function distributePrizes(montepremi, ranking, settings) {
  const n = ranking.length;
  if (!n || !montepremi) return [];
  const amounts = allocInt(montepremi, splitFor(n, settings));
  const sorted = [...ranking].sort((a, b) => b.points - a.points);
  const out = [];
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && sorted[j + 1].points === sorted[i].points) j++;
    const pot = amounts.slice(i, j + 1).reduce((a, b) => a + b, 0);
    const each = Math.round(pot / (j - i + 1));
    for (let k = i; k <= j; k++) out.push({ team_id: sorted[k].team_id, position: i + 1, points: sorted[k].points, amount: each, tie: j > i });
    i = j + 1;
  }
  return out;
}

const isGrandTour = (race) => race.category === '1' || race.category === '2';

/**
 * Calcola tutti i movimenti di cassa di una corsa per una lega.
 * race: {id, name, category, country, is_stage_race}
 * stages: [{id, number, kind, winner_id}]
 * result: {gc_winner_id, kom_winner_id, points_winner_id} | null
 * leaderDays: [{stage_id, rider_id}]
 * lineups: [{team_id, rider_id, points}]
 * teams: [{id, name, country, tech_specialty}]
 * riders: Map rider_id -> {name, nationality}
 */
export function computeRaceLedger({ race, stages, result, leaderDays, lineups, teams, riders, settings }) {
  const rows = [];
  const add = (team_id, kind, amount, note) => {
    if (amount) rows.push({ team_id, kind, amount: round2(amount), race_id: race.id, note });
  };
  const riderName = (id) => riders.get(id)?.name ?? `#${id}`;

  const lineupByTeam = new Map(teams.map((t) => [t.id, new Set()]));
  const pointsByTeam = new Map(teams.map((t) => [t.id, 0]));
  for (const l of lineups) {
    if (!lineupByTeam.has(l.team_id)) continue;
    lineupByTeam.get(l.team_id).add(l.rider_id);
    pointsByTeam.set(l.team_id, pointsByTeam.get(l.team_id) + Number(l.points || 0));
  }

  // 1) Premi corsa in base alla classifica della lega in questa corsa
  const ranking = teams.map((t) => ({ team_id: t.id, points: round2(pointsByTeam.get(t.id)) }));
  const prizes = distributePrizes(settings.montepremi?.[race.category] ?? 0, ranking, settings);
  for (const p of prizes) add(p.team_id, 'premio_corsa', p.amount, `${p.position}° posto${p.tie ? ' (pari merito)' : ''} · ${p.points} punti`);

  const stagesSorted = [...stages].sort((a, b) => a.number - b.number);
  const stageLabel = (s) => (race.is_stage_race ? (s.number === 0 ? 'prologo' : `tappa ${s.number}`) : 'vittoria');

  for (const t of teams) {
    const mine = lineupByTeam.get(t.id);
    const naz = settings.nazioni?.[t.country];

    // 2) Sponsor nazionale: vittorie nelle corse di casa
    if (naz && naz.bonus_vittoria && t.country !== 'XX' && race.country === t.country) {
      for (const s of stagesSorted) {
        if (!s.winner_id || s.kind === 'ttt' || !mine.has(s.winner_id)) continue;
        const nat = riders.get(s.winner_id)?.nationality;
        const doppio = nat === t.country;
        add(t.id, 'bonus_nazionale', naz.bonus_vittoria * (doppio ? 2 : 1), `${riderName(s.winner_id)} · ${stageLabel(s)}${doppio ? ' · corridore connazionale ×2' : ''}`);
      }
    }

    // 3) Premio speciale della nazione
    const sp = naz?.speciale;
    if (sp && race.country === t.country && sp.categorie?.includes(race.category)) {
      if (sp.tipo === 'gc' && race.is_stage_race && result?.gc_winner_id && mine.has(result.gc_winner_id)) {
        add(t.id, 'bonus_speciale_nazionale', sp.cr, `${riderName(result.gc_winner_id)} · ${sp.nota}`);
      }
      if (sp.tipo === 'vittoria' && !race.is_stage_race) {
        const w = stagesSorted[0]?.winner_id;
        if (w && mine.has(w)) add(t.id, 'bonus_speciale_nazionale', sp.cr, `${riderName(w)} · ${sp.nota}`);
      }
    }

    // 4) Sponsor tecnico
    const st = settings.sponsor_tecnico ?? {};
    if (t.tech_specialty === 'salita' && race.is_stage_race && result?.kom_winner_id && mine.has(result.kom_winner_id)) {
      add(t.id, 'bonus_tecnico', isGrandTour(race) ? st.salita.grande_giro : st.salita.altre, `${riderName(result.kom_winner_id)} · classifica scalatori`);
    }
    if (t.tech_specialty === 'volata' && race.is_stage_race && result?.points_winner_id && mine.has(result.points_winner_id)) {
      add(t.id, 'bonus_tecnico', isGrandTour(race) ? st.volata.grande_giro : st.volata.altre, `${riderName(result.points_winner_id)} · classifica a punti`);
    }
    if (t.tech_specialty === 'crono') {
      for (const s of stagesSorted) {
        if (s.kind === 'itt' && s.winner_id && mine.has(s.winner_id)) add(t.id, 'bonus_tecnico', st.crono, `${riderName(s.winner_id)} · cronometro ${stageLabel(s)}`);
      }
    }
    if (t.tech_specialty === 'classiche' && !race.is_stage_race) {
      const s = stagesSorted[0];
      if (s && s.kind === 'road' && s.winner_id && mine.has(s.winner_id)) add(t.id, 'bonus_tecnico', st.classiche, `${riderName(s.winner_id)} · vittoria in linea`);
    }

    // 5) Giorni in maglia di leader
    const bm = settings.bonus_maglia_leader ?? { grande_giro: 0, altre: 0 };
    const perDay = isGrandTour(race) ? bm.grande_giro : bm.altre;
    const stageIds = new Set(stages.map((s) => s.id));
    const days = leaderDays.filter((d) => stageIds.has(d.stage_id) && mine.has(d.rider_id));
    if (race.is_stage_race && days.length && perDay) {
      const byRider = {};
      for (const d of days) byRider[d.rider_id] = (byRider[d.rider_id] || 0) + 1;
      for (const [rid, n] of Object.entries(byRider)) add(t.id, 'bonus_maglia', n * perDay, `${riderName(Number(rid))} · ${n} giorni in maglia`);
    }
  }
  return rows;
}

// Costo di un contratto nella stagione indicata (già moltiplicato per il coefficiente del Paese).
export function contractSeasonCost(c, season, settings, coeff) {
  const end = c.start_season + c.years - 1;
  if (season < c.start_season || season > end) return 0;
  if (c.is_stagiaire) return season === c.start_season ? settings.costo_stagista ?? 1 : 0;
  const salary = Number(c.salary_current);
  if (c.status === 'cut' && c.cut_season != null && season > c.cut_season) {
    return round2(salary * (settings.taglio_quota_anni_successivi ?? 0.5) * coeff);
  }
  const factor = season === c.start_season ? settings.pro_rata_finestre?.[c.joined_window || 'inizio'] ?? 1 : 1;
  return round2(salary * factor * coeff);
}

// Fascia di rendimento di ogni corridore rispetto a tutti quelli sotto contratto nella lega.
export function performanceBands(riderIds, seasonPoints) {
  const list = [...new Set(riderIds)].map((id) => ({ id, pts: seasonPoints.get(id) ?? 0 }));
  list.sort((a, b) => b.pts - a.pts);
  const n = list.length;
  const band = new Map();
  list.forEach((r, i) => {
    // a parità di punti vale la posizione migliore
    const first = list.findIndex((x) => x.pts === r.pts);
    const pct = first / n;
    band.set(r.id, pct < 0.1 ? 'top10' : pct < 0.3 ? 'top30' : pct < 0.6 ? 'top60' : 'resto');
  });
  return band;
}

export function adjustedSalary(c, band, settings) {
  const a = settings.adeguamento;
  const pct = band === 'top10' ? a.top10 : band === 'top30' ? a.top30 : 0;
  const cur = Number(c.salary_current);
  if (!pct) return cur;
  const cap = round2(Number(c.salary_initial) * (1 + a.cap_totale));
  return Math.min(Math.ceil(cur * (1 + pct)), Math.max(cap, cur));
}

export function renewalSalary(c, band, settings) {
  const r = settings.rinnovo;
  let s = Number(c.salary_current) * (1 + (r[band] ?? 0));
  if (c.is_neopro) s *= 1 - r.sconto_neopro;
  return Math.max(settings.stipendio_minimo ?? 1, Math.ceil(s));
}

/**
 * Chiusura di una stagione.
 * Restituisce i movimenti di cassa di fine anno, gli adeguamenti dei pluriennali
 * e i contratti in scadenza con lo stipendio proposto per il rinnovo.
 */
export function closeSeason({ teams, contracts, settings, season, seasonPoints }) {
  const ledger = [];
  const add = (team_id, kind, amount, note) => amount && ledger.push({ team_id, kind, amount: round2(amount), note, season });
  for (const t of teams) {
    const naz = settings.nazioni[t.country];
    const coeff = naz.coeff;
    const mine = contracts.filter((c) => c.team_id === t.id);
    const stip = mine.reduce((s, c) => s + contractSeasonCost(c, season, settings, coeff), 0);
    add(t.id, 'stipendi', -stip, `Stipendi ${season} (coeff. ×${coeff})`);
    add(t.id, 'gestione', -(settings.gestione_base * coeff), `Costi di gestione ${season}`);
    const sp = settings.sponsor_principale[t.sponsor_offer];
    if (sp) {
      add(t.id, 'sponsor_principale', sp.fisso, `${t.sponsor_brand || 'Sponsor principale'} · parte fissa`);
      if (sp.bonus && t.sponsor_goal_met) add(t.id, 'sponsor_principale', sp.bonus, `${t.sponsor_brand || 'Sponsor principale'} · obiettivo raggiunto`);
    }
    if (t.tech_brand || t.tech_specialty) add(t.id, 'sponsor_tecnico', settings.sponsor_tecnico.fisso, `${t.tech_brand || 'Sponsor tecnico'} · parte fissa`);
    add(t.id, 'sponsor_nazionale', naz.fisso, `Sponsor nazionale · parte fissa`);
  }

  const active = contracts.filter((c) => c.status === 'active' && !c.is_stagiaire);
  const bands = performanceBands(active.map((c) => c.rider_id), seasonPoints);
  const adjustments = [];
  const expiring = [];
  for (const c of active) {
    const end = c.start_season + c.years - 1;
    const band = bands.get(c.rider_id);
    if (end > season) {
      // il primo contratto dei neopro non ha adeguamenti
      if (c.is_neopro) continue;
      const nuovo = adjustedSalary(c, band, settings);
      if (nuovo !== Number(c.salary_current)) adjustments.push({ contract_id: c.id, rider_id: c.rider_id, band, da: Number(c.salary_current), a: nuovo });
    } else if (end === season) {
      expiring.push({ contract_id: c.id, rider_id: c.rider_id, team_id: c.team_id, band, attuale: Number(c.salary_current), proposto: renewalSalary(c, band, settings) });
    }
  }
  return { ledger, adjustments, expiring };
}

// Vittorie (tappe e corse in linea, escluse cronosquadre) dei corridori schierati: per l'obiettivo dello sponsor.
export function countWins(stagesByRace, lineupsByRace, teamId) {
  let n = 0;
  for (const [raceId, stages] of stagesByRace) {
    const mine = new Set((lineupsByRace.get(raceId) || []).filter((l) => l.team_id === teamId).map((l) => l.rider_id));
    for (const s of stages) if (s.winner_id && s.kind !== 'ttt' && mine.has(s.winner_id)) n++;
  }
  return n;
}

// Controlli sulla rosa: dimensione, under 25, neopro.
export function validateRoster(contracts, ridersById, settings, season) {
  const list = contracts.filter((c) => c.status === 'active' && !c.is_stagiaire);
  const n = list.length;
  const neopro = list.filter((c) => c.is_neopro).length;
  const max = settings.rosa_max + Math.min(neopro, settings.rosa_max_neopro - settings.rosa_max);
  const ref = new Date(`${season}-01-01T00:00:00Z`);
  const under25 = list.filter((c) => {
    const b = ridersById.get(c.rider_id)?.birth_date;
    if (!b) return false;
    const d = new Date(`${b}T00:00:00Z`);
    let age = ref.getUTCFullYear() - d.getUTCFullYear();
    if (ref.getUTCMonth() < d.getUTCMonth() || (ref.getUTCMonth() === d.getUTCMonth() && ref.getUTCDate() < d.getUTCDate())) age--;
    return age < 25;
  }).length;
  const issues = [];
  if (n < settings.rosa_min) issues.push(`Rosa di ${n} corridori: il minimo è ${settings.rosa_min}`);
  if (n > max) issues.push(`Rosa di ${n} corridori: il massimo è ${max}${neopro ? ` (con ${Math.min(neopro, 2)} neopro)` : ''}`);
  if (under25 < settings.under25_min) issues.push(`Under 25: ${under25}, ne servono almeno ${settings.under25_min}`);
  return { n, neopro, under25, max, issues };
}

// Spesa prevista di inizio stagione: stipendi + gestione.
export function plannedSpend(teamContracts, settings, season, coeff) {
  const stip = teamContracts.reduce((s, c) => s + contractSeasonCost(c, season, settings, coeff), 0);
  return round2(stip + settings.gestione_base * coeff);
}

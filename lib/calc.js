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

/** Classifica della lega in una corsa: punti totali e punti dei corridori dal migliore in giù (per il pari merito). */
export function buildRanking(teams, lineups) {
  return teams.map((t) => {
    const pts = lineups.filter((l) => l.team_id === t.id).map((l) => Number(l.points || 0)).sort((a, b) => b - a);
    return { team_id: t.id, name: t.name || '', points: round2(pts.reduce((a, b) => a + b, 0)), best: pts };
  });
}

// Pari merito: a chi ha il miglior corridore (poi il secondo, ...), infine l'ordine alfabetico della squadra.
const tieBreak = (a, b) => {
  const x = a.best || [], y = b.best || [];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (y[i] ?? -1) - (x[i] ?? -1);
    if (d) return d;
  }
  return String(a.name || a.team_id).localeCompare(String(b.name || b.team_id));
};

// ranking: [{team_id, points, best?}] di tutte le squadre della lega.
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
    // pari merito: il premio delle posizioni occupate si divide in crediti interi;
    // i crediti che avanzano vanno a chi ha il corridore con più fantapoints
    const group = sorted.slice(i, j + 1).sort(tieBreak);
    const pot = amounts.slice(i, j + 1).reduce((a, b) => a + b, 0);
    const base = Math.floor(pot / group.length);
    let rest = pot - base * group.length;
    for (const g of group) out.push({ team_id: g.team_id, position: i + 1, points: g.points, amount: base + (rest-- > 0 ? 1 : 0), tie: j > i });
    i = j + 1;
  }
  return out;
}

const isGrandTour = (race) => race.category === '1' || race.category === '2';

/**
 * Calcola tutti i movimenti di cassa di una corsa per una lega.
 * race: {id, name, category, country, is_stage_race}
 * stages: [{id, number, kind, winner_id}]
 * result: {gc_winner_id, gc_second_id, gc_third_id, kom_winner_id, points_winner_id} | null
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
  const ranking = buildRanking(teams, lineups.filter((l) => lineupByTeam.has(l.team_id)));
  const prizes = distributePrizes(settings.montepremi?.[race.category] ?? 0, ranking, settings);
  for (const p of prizes) add(p.team_id, 'premio_corsa', p.amount, `${p.position}° posto${p.tie ? ' (pari merito)' : ''} · ${p.points} punti`);

  const stagesSorted = [...stages].sort((a, b) => a.number - b.number);
  const stageLabel = (s) => (race.is_stage_race ? (s.number === 0 ? 'prologo' : `tappa ${s.number}`) : 'vittoria');

  // 1b) Premi per i risultati dei corridori schierati: tappe, corse di un giorno, classifica finale
  const pr = settings.premi_risultati?.[race.category];
  if (pr) {
    const owner = (rid) => (rid ? teams.find((t) => lineupByTeam.get(t.id).has(rid)) : null);
    for (const s of stagesSorted) {
      if (!s.winner_id || s.kind === 'ttt') continue;
      const cr = race.is_stage_race ? pr.tappa : pr.vittoria;
      const t = owner(s.winner_id);
      if (t && cr) add(t.id, 'premio_risultato', cr, `${riderName(s.winner_id)} · ${race.is_stage_race ? `vittoria ${stageLabel(s)}` : 'vittoria'}`);
    }
    if (race.is_stage_race) {
      [result?.gc_winner_id, result?.gc_second_id, result?.gc_third_id].forEach((rid, k) => {
        const cr = pr.generale?.[k];
        const t = owner(rid);
        if (t && cr) add(t.id, 'premio_risultato', cr, `${riderName(rid)} · ${k + 1}° nella classifica finale`);
      });
    }
  }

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
        const cr = typeof st.crono === 'number' ? st.crono : isGrandTour(race) ? st.crono?.grande_giro : st.crono?.altre;
        if (s.kind === 'itt' && s.winner_id && mine.has(s.winner_id)) add(t.id, 'bonus_tecnico', cr, `${riderName(s.winner_id)} · cronometro ${stageLabel(s)}`);
      }
    }
    if (t.tech_specialty === 'classiche' && !race.is_stage_race) {
      const s = stagesSorted[0];
      const cr = typeof st.classiche === 'number' ? st.classiche : race.category === '2.5' ? st.classiche?.monumenti : st.classiche?.altre;
      if (s && s.kind === 'road' && s.winner_id && mine.has(s.winner_id)) add(t.id, 'bonus_tecnico', cr, `${riderName(s.winner_id)} · vittoria in linea${race.category === '2.5' ? ' (monumento)' : ''}`);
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
  if (c.status === 'released' && c.cut_season != null) {
    // rescissione consensuale: si paga solo la parte di stagione fino alla finestra, poi più niente
    if (season > c.cut_season) return 0;
    if (season === c.cut_season) {
      const fJoin = season === c.start_season ? settings.pro_rata_finestre?.[c.joined_window || 'inizio'] ?? 1 : 1;
      const fRel = c.cut_window ? settings.pro_rata_finestre?.[c.cut_window] ?? 0 : 1;
      return round2(salary * Math.max(0, fJoin - fRel) * coeff);
    }
  }
  if (c.status === 'cut' && c.cut_season != null && season > c.cut_season) {
    return round2(salary * (settings.taglio_quota_anni_successivi ?? 0.5) * coeff);
  }
  const factor = season === c.start_season ? settings.pro_rata_finestre?.[c.joined_window || 'inizio'] ?? 1 : 1;
  return round2(salary * factor * coeff);
}

// Adeguamento dei pluriennali (regolamento 5.2): si applica solo se lo stipendio è sotto la soglia.
// aumento = punti della stagione / (stipendio × divisore), arrotondato.
export function adjustment(c, points, settings) {
  const a = settings.adeguamento || {};
  const salary = Number(c.salary_current);
  if (!(salary > 0) || salary >= (a.soglia ?? 16)) return 0;
  const raw = Number(points || 0) / (salary * (a.divisore ?? 10));
  return a.arrotondamento === 'su' ? Math.ceil(raw) : Math.floor(raw);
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
      add(t.id, 'sponsor_principale', sp.fisso, `${t.sponsor_label || t.sponsor_brand || 'Sponsor principale'} · parte fissa`);
      if (sp.bonus && t.sponsor_goal_met) add(t.id, 'sponsor_principale', sp.bonus, `${t.sponsor_label || t.sponsor_brand || 'Sponsor principale'} · obiettivo raggiunto`);
    }
    if (t.tech_brand || t.tech_specialty) add(t.id, 'sponsor_tecnico', settings.sponsor_tecnico.fisso, `${t.tech_brand || 'Sponsor tecnico'} · parte fissa`);
    add(t.id, 'sponsor_nazionale', naz.fisso, `Sponsor nazionale · parte fissa`);
  }

  const active = contracts.filter((c) => c.status === 'active' && !c.is_stagiaire);
  const adjustments = [];
  const expiring = [];
  for (const c of active) {
    const end = c.start_season + c.years - 1;
    const pts = seasonPoints.get(c.rider_id) ?? 0;
    if (end > season) {
      // il primo contratto dei neopro non ha adeguamenti
      if (c.is_neopro) continue;
      const plus = adjustment(c, pts, settings);
      if (plus > 0) adjustments.push({ contract_id: c.id, rider_id: c.rider_id, team_id: c.team_id, punti: pts, da: Number(c.salary_current), a: Number(c.salary_current) + plus });
    } else if (end === season) {
      expiring.push({ contract_id: c.id, rider_id: c.rider_id, team_id: c.team_id, punti: pts, attuale: Number(c.salary_current), proposto: Number(c.salary_current) });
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

/**
 * Situazione economica di una squadra: impegni della stagione in corso e previsione della successiva.
 * Le entrate previste sono solo le parti fisse degli sponsor; premi, bonus e adeguamenti non sono prevedibili.
 */
export function teamForecast({ team, contracts, settings, season, cash }) {
  const naz = settings.nazioni[team.country] || { coeff: 1, fisso: 0 };
  const coeff = naz.coeff;
  const mine = contracts.filter((c) => c.team_id === team.id);
  const righe = mine
    .map((c) => ({ c, ora: contractSeasonCost(c, season, settings, coeff), poi: contractSeasonCost(c, season + 1, settings, coeff) }))
    .filter((r) => r.ora || r.poi);
  const stipendiOra = righe.reduce((s, r) => s + r.ora, 0);
  const stipendiPoi = righe.reduce((s, r) => s + r.poi, 0);
  const gestione = settings.gestione_base * coeff;
  const sp = settings.sponsor_principale[team.sponsor_offer];
  const entrateFisse = (sp?.fisso || 0) + (team.tech_brand || team.tech_specialty ? settings.sponsor_tecnico.fisso : 0) + (naz.fisso || 0);
  // la cassa ha già scalato stipendi e gestione della stagione in corso (vedi seasonChargeRows)
  const cassaFine = cash + entrateFisse;
  const impegniPoi = stipendiPoi + gestione;
  return {
    coeff,
    righe,
    stipendiOra: round2(stipendiOra),
    stipendiPoi: round2(stipendiPoi),
    gestione: round2(gestione),
    entrateFisse: round2(entrateFisse),
    cassaFine: round2(cassaFine),
    impegniPoi: round2(impegniPoi),
    disponibilePoi: round2(cassaFine - impegniPoi),
  };
}

/**
 * Costi della stagione in corso scalati subito dalla cassa: gestione a inizio stagione
 * e una riga per ogni contratto (stipendio dell'anno, quota dei tagli, stagisti), alla firma.
 * Sono movimenti "virtuali" che seguono il mercato; alla chiusura della stagione diventano definitivi.
 */
export function seasonChargeRows({ teams, contracts, settings, season, seasonStart = '' }) {
  const rows = [];
  const num = (n) => String(n).replace('.', ',');
  for (const t of teams) {
    const coeff = settings.nazioni[t.country]?.coeff ?? 1;
    rows.push({ id: `v-gest-${t.id}`, virtual: true, team_id: t.id, season, kind: 'gestione', created_at: seasonStart, amount: -round2(settings.gestione_base * coeff), note: `Costi di gestione ${season} (${settings.gestione_base} × ${num(coeff)})` });
    const mine = contracts.filter((c) => c.team_id === t.id).sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
    for (const c of mine) {
      const cost = contractSeasonCost(c, season, settings, coeff);
      if (!cost) continue;
      const name = c.riders?.name || `Corridore ${c.rider_id}`;
      let det;
      if (c.is_stagiaire) det = 'stagista';
      else if (c.status === 'released') det = `rescissione consensuale ${c.cut_window ? `(${c.cut_window === 'giro' ? 'prima del Giro' : c.cut_window === 'tour' ? 'prima del Tour' : 'prima della Vuelta'})` : ''} · pagata solo la parte di stagione già corsa`;
      else if (c.status === 'cut' && c.cut_season != null && season > c.cut_season) det = `tagliato nel ${c.cut_season} · quota ${Math.round((settings.taglio_quota_anni_successivi ?? 0.5) * 100)}%`;
      else {
        const anno = season - c.start_season + 1;
        const f = season === c.start_season ? settings.pro_rata_finestre?.[c.joined_window || 'inizio'] ?? 1 : 1;
        det = `${num(c.salary_current)} cr × ${num(coeff)} · anno ${anno} di ${c.years}${f !== 1 ? ` · firmato ${c.joined_window === 'giro' ? 'prima del Giro' : c.joined_window === 'tour' ? 'prima del Tour' : 'prima della Vuelta'} (×${num(f)})` : ''}${c.status === 'cut' ? ' · tagliato' : ''}`;
      }
      const at = String(c.created_at || '') > seasonStart ? String(c.created_at) : seasonStart;
      rows.push({ id: `v-c-${c.id}`, virtual: true, team_id: t.id, season, kind: 'stipendi', created_at: at, amount: -round2(cost), note: `${name} · ${det}` });
    }
  }
  return rows;
}

const KIND_ORDER = { cassa_iniziale: 0, gestione: 1, stipendi: 2, stagista: 2, taglio: 2 };
/** Ordine dei movimenti della stagione: cassa iniziale, gestione, contratti, poi tutto il resto in ordine di data. */
export function orderSeasonRows(rows, seasonStart = '') {
  const t = (r) => { const x = String(r.created_at || ''); return x > seasonStart ? x : seasonStart; };
  return [...rows].sort((a, b) => t(a).localeCompare(t(b)) || (KIND_ORDER[a.kind] ?? 3) - (KIND_ORDER[b.kind] ?? 3));
}

/**
 * Quanto si può spendere in contratti. Crediti = costo effettivo in cassa;
 * nominale = somma degli stipendi da contratto (costo ÷ coefficiente del Paese).
 * - inizio stagione: cassa iniziale − costi di gestione;
 * - residuo: cassa attuale (gestione e contratti firmati sono già scalati);
 * - nella finestra aperta lo stipendio pesa solo per la quota pro-rata.
 */
export function teamBudget({ ledger, team, season, settings, window = 'inizio' }) {
  const coeff = settings.nazioni[team.country]?.coeff ?? 1;
  const mine = ledger.filter((l) => l.team_id === team.id);
  const inizio = mine.filter((l) => l.season < season || (l.season === season && l.kind === 'cassa_iniziale')).reduce((s, l) => s + Number(l.amount), 0);
  const gestione = settings.gestione_base * coeff;
  const cash = mine.reduce((s, l) => s + Number(l.amount), 0);
  const f = settings.pro_rata_finestre?.[window] ?? 1;
  const maxInizio = inizio - gestione;
  return {
    coeff, gestione: round2(gestione), inizio: round2(inizio),
    maxInizio: round2(maxInizio), maxInizioNom: round2(maxInizio / coeff),
    residuo: round2(cash), residuoNom: round2(cash / coeff),
    window, f, residuoNomFinestra: round2(cash / (coeff * f)),
  };
}

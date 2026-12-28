import test from 'node:test';
import assert from 'node:assert/strict';
import { allocInt, distributePrizes, computeRaceLedger, contractSeasonCost, adjustment, closeSeason, validateRoster, teamForecast, seasonChargeRows, orderSeasonRows, teamBudget } from '../lib/calc.js';
import { DEFAULT_SETTINGS as S, mergeSettings } from '../lib/rules.js';

test('allocInt rispetta il montepremi', () => {
  assert.deepEqual(allocInt(100, S.ripartizione['7']), [30, 22, 16, 12, 9, 7, 4]);
  assert.deepEqual(allocInt(11, S.ripartizione['8']), [3, 2, 2, 1, 1, 1, 1, 0]);
  for (const n of ['6', '7', '8']) for (const m of Object.values(S.montepremi)) assert.equal(allocInt(m, S.ripartizione[n]).reduce((a, b) => a + b), m);
});

test('premi con pari merito', () => {
  const r = distributePrizes(100, [
    { team_id: 'a', points: 50 }, { team_id: 'b', points: 80 }, { team_id: 'c', points: 50 },
    { team_id: 'd', points: 10 }, { team_id: 'e', points: 5 }, { team_id: 'f', points: 0 },
  ], S);
  const m = Object.fromEntries(r.map((x) => [x.team_id, x.amount]));
  assert.equal(m.b, 32);
  assert.equal(m.a, 20); // (23+17)/2
  assert.equal(m.c, 20);
  assert.equal(m.d, 13);
});

test('bonus di una corsa a tappe (Giro)', () => {
  const race = { id: 1, name: "Giro d'Italia", category: '2', country: 'IT', is_stage_race: true };
  const stages = [
    { id: 11, number: 1, kind: 'itt', winner_id: 100 },
    { id: 12, number: 2, kind: 'road', winner_id: 101 },
    { id: 13, number: 3, kind: 'ttt', winner_id: 100 },
  ];
  const teams = [
    { id: 'T1', country: 'IT', tech_specialty: 'salita' },
    { id: 'T2', country: 'XX', tech_specialty: 'crono' },
  ];
  const riders = new Map([[100, { name: 'Valdesi', nationality: 'IT' }], [101, { name: 'Fermont', nationality: 'FR' }], [102, { name: 'Ríos', nationality: 'ES' }]]);
  const lineups = [
    { team_id: 'T1', rider_id: 100, points: 120 },
    { team_id: 'T1', rider_id: 101, points: 40 },
    { team_id: 'T2', rider_id: 102, points: 70 },
  ];
  const result = { gc_winner_id: 100, kom_winner_id: 100, points_winner_id: 101 };
  const leaderDays = [{ stage_id: 11, rider_id: 100 }, { stage_id: 12, rider_id: 100 }];
  const rows = computeRaceLedger({ race, stages, result, leaderDays, lineups, teams, riders, settings: S });
  const sum = (team, kind) => rows.filter((r) => r.team_id === team && r.kind === kind).reduce((a, r) => a + r.amount, 0);
  // 2 squadre: ripartizione decrescente 2/3 e 1/3 di 43
  assert.equal(sum('T1', 'premio_corsa') + sum('T2', 'premio_corsa'), 43);
  // premi risultati Giro: 2 tappe da 2 cr (la cronosquadre non conta) + vittoria finale 25
  assert.equal(sum('T1', 'premio_risultato'), 2 + 2 + 25);
  const pod = computeRaceLedger({ race, stages: [], result: { gc_winner_id: 102, gc_second_id: 100, gc_third_id: 101 }, leaderDays: [], lineups, teams, riders, settings: S });
  assert.equal(pod.filter((r) => r.team_id === 'T1' && r.kind === 'premio_risultato').reduce((a, r) => a + r.amount, 0), 12 + 8);
  assert.equal(pod.filter((r) => r.team_id === 'T2' && r.kind === 'premio_risultato').reduce((a, r) => a + r.amount, 0), 25);
  assert.equal(sum('T1', 'bonus_nazionale'), 10 + 5); // crono di Valdesi (italiano x2) + tappa di Fermont
  assert.equal(sum('T1', 'bonus_speciale_nazionale'), 35); // maglia rosa
  assert.equal(sum('T1', 'bonus_tecnico'), 10); // scalatori in un Grande Giro
  assert.equal(sum('T1', 'bonus_maglia'), 4); // 2 giorni x 2
  assert.equal(sum('T2', 'bonus_tecnico'), 0); // la crono l'ha vinta un corridore di T1
});

test('classica belga: speciale e classiche', () => {
  const race = { id: 2, name: 'Giro delle Fiandre', category: '2.5', country: 'BE', is_stage_race: false };
  const stages = [{ id: 21, number: 1, kind: 'road', winner_id: 200 }];
  const teams = [{ id: 'B', country: 'BE', tech_specialty: 'classiche' }];
  const riders = new Map([[200, { name: 'Broek', nationality: 'BE' }]]);
  const rows = computeRaceLedger({ race, stages, result: null, leaderDays: [], lineups: [{ team_id: 'B', rider_id: 200, points: 90 }], teams, riders, settings: S });
  const k = Object.fromEntries(rows.map((r) => [r.kind, (r.kind in {} ? 0 : 0) + r.amount]));
  assert.equal(k.bonus_nazionale, 8);
  assert.equal(k.bonus_speciale_nazionale, 22);
  assert.equal(k.bonus_tecnico, 5); // monumento: 5 cr allo sponsor tecnico delle classiche
});

test('costi dei contratti', () => {
  const c = { start_season: 2027, years: 3, salary_current: 40, salary_initial: 40, status: 'active', joined_window: 'inizio' };
  assert.equal(contractSeasonCost(c, 2027, S, 1.15), 46);
  assert.equal(contractSeasonCost({ ...c, joined_window: 'tour' }, 2027, S, 1), 20);
  assert.equal(contractSeasonCost({ ...c, status: 'cut', cut_season: 2027 }, 2027, S, 1), 40);
  assert.equal(contractSeasonCost({ ...c, status: 'cut', cut_season: 2027 }, 2028, S, 1), 20);
  assert.equal(contractSeasonCost(c, 2030, S, 1), 0);
});

test('adeguamento del regolamento (esempio 14 cr, 2500 punti)', () => {
  assert.equal(adjustment({ salary_current: 14 }, 2500, S), 17); // 2500 / 140 = 17,86 -> 17
  assert.equal(adjustment({ salary_current: 14 }, 2500, { ...S, adeguamento: { ...S.adeguamento, arrotondamento: 'su' } }), 18);
  assert.equal(adjustment({ salary_current: 16 }, 9000, S), 0); // dalla soglia in su niente adeguamento
  assert.equal(adjustment({ salary_current: 5 }, 30, S), 0);
});

test('regole vecchie unite a quelle nuove', () => {
  const m = mergeSettings({ cassa_iniziale: 600, adeguamento: { top10: 0.2, top30: 0.1, cap_totale: 0.3 } });
  assert.equal(m.cassa_iniziale, 600);
  assert.deepEqual(m.adeguamento, S.adeguamento);
  assert.equal(m.nazioni.IT.coeff, 1.15);
});

test('chiusura stagione', () => {
  const teams = [{ id: 'T', country: 'IT', sponsor_offer: 'equilibrata', sponsor_goal_met: true, tech_specialty: 'salita', tech_brand: 'Colnago', sponsor_brand: 'Caffè Torre Pendente' }];
  const contracts = [
    { id: 'c1', team_id: 'T', rider_id: 1, salary_initial: 80, salary_current: 80, start_season: 2027, years: 3, status: 'active', joined_window: 'inizio' },
    { id: 'c2', team_id: 'T', rider_id: 2, salary_initial: 10, salary_current: 10, start_season: 2027, years: 1, status: 'active', joined_window: 'inizio' },
    { id: 'c3', team_id: 'T', rider_id: 3, salary_initial: 14, salary_current: 14, start_season: 2027, years: 2, status: 'active', joined_window: 'inizio' },
  ];
  const pts = new Map([[1, 5000], [2, 10], [3, 2500]]);
  const out = closeSeason({ teams, contracts, settings: S, season: 2027, seasonPoints: pts });
  const tot = out.ledger.reduce((a, r) => a + r.amount, 0);
  // entrate 210+70+35+22 = 337; uscite (104*1.15) + 45*1.15 = 171.35
  assert.equal(Math.round(tot * 100) / 100, Math.round((337 - 171.35) * 100) / 100);
  assert.equal(out.adjustments.length, 1); // solo c3: c1 è sopra la soglia
  assert.equal(out.adjustments[0].a, 31);
  assert.equal(out.expiring.length, 1);
});

test('previsione finanziaria', () => {
  const team = { id: 'T', country: 'XX', sponsor_offer: 'prudente', tech_brand: 'Trek' };
  const contracts = [
    { team_id: 'T', rider_id: 1, salary_current: 100, salary_initial: 100, start_season: 2027, years: 2, status: 'active', joined_window: 'inizio' },
    { team_id: 'T', rider_id: 2, salary_current: 40, salary_initial: 40, start_season: 2027, years: 2, status: 'cut', cut_season: 2027, joined_window: 'inizio' },
  ];
  const f = teamForecast({ team, contracts, settings: S, season: 2027, cash: 500 });
  assert.equal(f.stipendiOra, 126); // (100+40)*0.9
  assert.equal(f.stipendiPoi, 108); // (100+20)*0.9
  assert.equal(f.entrateFisse, 250 + 35 + 28);
  assert.equal(f.cassaFine, 500 + 313); // la cassa ha già scalato i costi dell'anno
  assert.equal(f.disponibilePoi, f.cassaFine - (108 + 40.5));
  const v = seasonChargeRows({ teams: [team], contracts, settings: S, season: 2027 });
  assert.equal(v.filter((r) => r.kind === 'stipendi').reduce((a, r) => a + r.amount, 0), -126);
  assert.equal(v.find((r) => r.kind === 'gestione').amount, -40.5);
  const ord = orderSeasonRows([{ kind: 'premio_corsa', created_at: '2027-03-10' }, { kind: 'cassa_iniziale', created_at: '2027-01-02' }, ...v], '2027-01-02');
  assert.deepEqual(ord.map((r) => r.kind), ['cassa_iniziale', 'gestione', 'stipendi', 'stipendi', 'premio_corsa']);
});

test('controlli rosa', () => {
  const contracts = Array.from({ length: 26 }, (_, i) => ({ status: 'active', rider_id: i, is_neopro: false }));
  const riders = new Map(contracts.map((c) => [c.rider_id, { birth_date: c.rider_id < 2 ? '2004-05-01' : '1995-01-01' }]));
  const v = validateRoster(contracts, riders, S, 2027);
  assert.equal(v.under25, 2);
  assert.equal(v.issues.length, 2);
});

test('crediti massimi per i contratti', () => {
  const team = { id: 'A', country: 'IT' };
  const ledger = [
    { team_id: 'A', season: 2027, kind: 'cassa_iniziale', amount: 500 },
    { team_id: 'A', season: 2027, kind: 'gestione', amount: -51.75 },
    { team_id: 'A', season: 2027, kind: 'stipendi', amount: -115 },
    { team_id: 'A', season: 2027, kind: 'premio_corsa', amount: 20 },
  ];
  const b = teamBudget({ ledger, team, season: 2027, settings: S, window: 'giro' });
  assert.equal(b.maxInizio, 448.25);
  assert.equal(b.maxInizioNom, 389.78);
  assert.equal(b.residuo, 353.25);
  assert.equal(b.residuoNom, 307.17);
  assert.equal(b.residuoNomFinestra, 438.82);
});

test('pari merito: crediti interi, decide il miglior corridore', () => {
  const r = distributePrizes(16, [{ team_id: 'a', points: 325 }, { team_id: 'b', points: 121 }, { team_id: 'c', points: 29 }, { team_id: 'd', points: 29 }, { team_id: 'e', points: 19 }, { team_id: 'f', points: 7 }], S);
  assert.deepEqual(r.map((x) => x.amount), [5, 4, 3, 2, 1, 1]);
  assert.equal(r.reduce((a, x) => a + x.amount, 0), 16);
  // il credito in più va a chi ha il corridore con più fantapoints
  const r2 = distributePrizes(16, [{ team_id: 'a', points: 325 }, { team_id: 'b', points: 121 }, { team_id: 'c', points: 29, best: [20, 9] }, { team_id: 'd', points: 29, best: [25, 4] }, { team_id: 'e', points: 19 }, { team_id: 'f', points: 7 }], S);
  assert.equal(r2.find((x) => x.team_id === 'd').amount, 3);
  assert.equal(r2.find((x) => x.team_id === 'c').amount, 2);
  assert.ok(r2.every((x) => Number.isInteger(x.amount)));
});

test('premi risultati: monumento e corsa di un giorno', () => {
  const teams = [{ id: 'A', country: 'XX' }];
  const riders = new Map([[1, { name: 'Uno', nationality: 'SI' }]]);
  const lineups = [{ team_id: 'A', rider_id: 1, points: 50 }];
  const mon = computeRaceLedger({ race: { id: 9, category: '2.5', country: 'IT', is_stage_race: false }, stages: [{ id: 91, number: 1, kind: 'road', winner_id: 1 }], result: null, leaderDays: [], lineups, teams, riders, settings: S });
  assert.equal(mon.find((r) => r.kind === 'premio_risultato').amount, 15);
  const one = computeRaceLedger({ race: { id: 8, category: '4', country: 'IT', is_stage_race: false }, stages: [{ id: 81, number: 1, kind: 'road', winner_id: 1 }], result: null, leaderDays: [], lineups, teams, riders, settings: S });
  assert.equal(one.find((r) => r.kind === 'premio_risultato').amount, 5);
});

test('rescissione consensuale: A paga fino alla finestra, B il resto, niente penali', () => {
  const A = { id: 1, team_id: 'A', rider_id: 5, salary_current: 40, salary_initial: 40, start_season: 2026, years: 3, status: 'released', cut_season: 2027, cut_window: 'tour', joined_window: 'inizio' };
  const B = { id: 2, team_id: 'B', rider_id: 5, salary_current: 44, salary_initial: 44, start_season: 2027, years: 2, status: 'active', joined_window: 'tour' };
  assert.equal(contractSeasonCost(A, 2027, S, 1), 20); // metà stagione
  assert.equal(contractSeasonCost(A, 2028, S, 1), 0); // nessuna quota negli anni dopo
  assert.equal(contractSeasonCost(B, 2027, S, 1), 22); // pro-rata Tour
  assert.equal(contractSeasonCost({ ...A, cut_window: null }, 2027, S, 1), 0); // a inizio stagione
});

test('sponsor tecnico crono: 6 nei Grandi Giri, 4 nelle altre', () => {
  const teams = [{ id: 'C', country: 'XX', tech_specialty: 'crono' }];
  const riders = new Map([[7, { name: 'Crono', nationality: 'IT' }]]);
  const lineups = [{ team_id: 'C', rider_id: 7, points: 80 }];
  const run = (category) => computeRaceLedger({ race: { id: 1, category, country: 'FR', is_stage_race: true }, stages: [{ id: 1, number: 1, kind: 'itt', winner_id: 7 }], result: null, leaderDays: [], lineups, teams, riders, settings: S })
    .filter((r) => r.kind === 'bonus_tecnico').reduce((a, r) => a + r.amount, 0);
  assert.equal(run('1'), 6);
  assert.equal(run('3'), 4);
});

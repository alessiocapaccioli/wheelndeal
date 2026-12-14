import test from 'node:test';
import assert from 'node:assert/strict';
import { allocInt, distributePrizes, computeRaceLedger, contractSeasonCost, adjustedSalary, closeSeason, validateRoster } from '../lib/calc.js';
import { DEFAULT_SETTINGS as S } from '../lib/rules.js';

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
  // 2 squadre: ripartizione decrescente 2/3 e 1/3 di 85
  assert.equal(sum('T1', 'premio_corsa') + sum('T2', 'premio_corsa'), 85);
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
  assert.equal(k.bonus_tecnico, 3);
});

test('costi dei contratti', () => {
  const c = { start_season: 2027, years: 3, salary_current: 40, salary_initial: 40, status: 'active', joined_window: 'inizio' };
  assert.equal(contractSeasonCost(c, 2027, S, 1.15), 46);
  assert.equal(contractSeasonCost({ ...c, joined_window: 'tour' }, 2027, S, 1), 20);
  assert.equal(contractSeasonCost({ ...c, status: 'cut', cut_season: 2027 }, 2027, S, 1), 40);
  assert.equal(contractSeasonCost({ ...c, status: 'cut', cut_season: 2027 }, 2028, S, 1), 20);
  assert.equal(contractSeasonCost(c, 2030, S, 1), 0);
});

test('adeguamento con tetto del 30% (esempio Valdesi)', () => {
  const c = { salary_initial: 80, salary_current: 80 };
  const y1 = adjustedSalary(c, 'top10', S);
  assert.equal(y1, 96);
  assert.equal(adjustedSalary({ ...c, salary_current: y1 }, 'top10', S), 104);
  assert.equal(adjustedSalary(c, 'resto', S), 80);
});

test('chiusura stagione', () => {
  const teams = [{ id: 'T', country: 'IT', sponsor_offer: 'equilibrata', sponsor_goal_met: true, tech_specialty: 'salita', tech_brand: 'Colnago', sponsor_brand: 'Caffè Torre Pendente' }];
  const contracts = [
    { id: 'c1', team_id: 'T', rider_id: 1, salary_initial: 80, salary_current: 80, start_season: 2027, years: 3, status: 'active', joined_window: 'inizio' },
    { id: 'c2', team_id: 'T', rider_id: 2, salary_initial: 10, salary_current: 10, start_season: 2027, years: 1, status: 'active', joined_window: 'inizio' },
  ];
  const pts = new Map([[1, 500], [2, 10]]);
  const out = closeSeason({ teams, contracts, settings: S, season: 2027, seasonPoints: pts });
  const tot = out.ledger.reduce((a, r) => a + r.amount, 0);
  // entrate 210+70+35+22 = 337; uscite (90*1.15) + 45*1.15 = 155.25
  assert.equal(Math.round(tot * 100) / 100, 337 - 155.25);
  assert.equal(out.adjustments.length, 1);
  assert.equal(out.adjustments[0].a, 96);
  assert.equal(out.expiring.length, 1);
});

test('controlli rosa', () => {
  const contracts = Array.from({ length: 26 }, (_, i) => ({ status: 'active', rider_id: i, is_neopro: false }));
  const riders = new Map(contracts.map((c) => [c.rider_id, { birth_date: c.rider_id < 2 ? '2004-05-01' : '1995-01-01' }]));
  const v = validateRoster(contracts, riders, S, 2027);
  assert.equal(v.under25, 2);
  assert.equal(v.issues.length, 2);
});

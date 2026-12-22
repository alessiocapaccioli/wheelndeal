'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState, useCallback } from 'react';
import Shell from '@/components/Shell';
import { supabase, q } from '@/lib/supabase';
import { useLeague, fmt, sum } from '@/lib/useLeague';
import { computeRaceLedger, distributePrizes } from '@/lib/calc';
import { CATEGORY_LABEL, COUNTRIES } from '@/lib/rules';
import Flag from '@/components/Flag';

function LineupEditor({ team, roster, existing, max, onSave, readOnly }) {
  const init = Object.fromEntries(existing.map((e) => [e.rider_id, String(e.points)]));
  const [sel, setSel] = useState(init);
  const [busy, setBusy] = useState(false);
  const count = Object.keys(sel).length;
  const toggle = (rid) => {
    const n = { ...sel };
    if (rid in n) delete n[rid];
    else if (count < max) n[rid] = '0';
    setSel(n);
  };
  const total = sum(Object.values(sel), (v) => Number(String(v).replace(',', '.')) || 0);
  return (
    <div className="card">
      <div className="row">
        <Flag code={team.country} size={18} /><h3 style={{ margin: 0 }}>{team.name}</h3>
        <span className={`badge ${count === max ? 'green' : ''}`}>{count}/{max} schierati</span>
        <span className="badge gold">{fmt(total)} punti</span>
        <span className="spacer" />
        {!readOnly && <button disabled={busy} onClick={async () => { setBusy(true); await onSave(sel); setBusy(false); }}>Salva formazione e punti</button>}
      </div>
      <div className="table-wrap" style={{ marginTop: 8, maxHeight: 420 }}>
        <table>
          <thead><tr><th></th><th>Corridore</th><th className="num">Punti Fantacycling</th></tr></thead>
          <tbody>
            {roster.map((c) => {
              const on = c.rider_id in sel;
              if (readOnly && !on) return null;
              return (
                <tr key={c.rider_id}>
                  <td style={{ width: 30 }}><input type="checkbox" checked={on} disabled={readOnly || (!on && count >= max)} onChange={() => toggle(c.rider_id)} /></td>
                  <td>{c.riders?.name}</td>
                  <td className="num">
                    {on && (readOnly ? fmt(sel[c.rider_id]) : (
                      <input inputMode="decimal" style={{ width: 90, textAlign: 'right' }} value={sel[c.rider_id]} onChange={(e) => setSel({ ...sel, [c.rider_id]: e.target.value })} />
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Race({ session }) {
  const { id, raceId } = useParams();
  const { data, error, reload } = useLeague(id, session.user.id);
  const [race, setRace] = useState(null);
  const [extra, setExtra] = useState(null);
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState(null);

  const loadRace = useCallback(async () => {
    const r = await q(supabase.from('races').select('*').eq('id', raceId).single());
    const [stages, results, lineups] = await Promise.all([
      q(supabase.from('stages').select('*').eq('race_id', raceId).order('number')),
      q(supabase.from('race_results').select('*').eq('race_id', raceId)),
      q(supabase.from('lineup_entries').select('*').eq('league_id', id).eq('race_id', raceId)),
    ]);
    const leaderDays = stages.length ? await q(supabase.from('leader_days').select('*').in('stage_id', stages.map((s) => s.id))) : [];
    const result = results[0] || null;
    const ids = new Set([...stages.map((s) => s.winner_id), ...leaderDays.map((d) => d.rider_id), result?.gc_winner_id, result?.gc_second_id, result?.gc_third_id, result?.kom_winner_id, result?.points_winner_id].filter(Boolean));
    const winners = ids.size ? await q(supabase.from('riders').select('id,name,nationality').in('id', [...ids])) : [];
    setRace(r);
    setExtra({ stages, result, lineups, leaderDays, winners });
  }, [id, raceId]);

  useEffect(() => { loadRace().catch((e) => setErr(e.message)); }, [loadRace]);

  if (error || err) return <div className="alert err">{error || err}</div>;
  if (!data || !race || !extra) return <div className="muted">Caricamento…</div>;
  const { league, teams, contracts, settings, ledger, isCommissioner } = data;
  const max = settings.corridori_schierati ?? 9;

  const riders = new Map();
  for (const c of contracts) if (c.riders) riders.set(c.rider_id, { name: c.riders.name, nationality: c.riders.nationality });
  for (const w of extra.winners) riders.set(w.id, w);
  const name = (rid) => riders.get(rid)?.name || '—';

  async function saveLineup(team, sel) {
    setErr(null); setMsg(null);
    try {
      await q(supabase.from('lineup_entries').delete().eq('league_id', league.id).eq('race_id', race.id).eq('team_id', team.id));
      const rows = Object.entries(sel).map(([rid, pts]) => ({ league_id: league.id, race_id: race.id, team_id: team.id, rider_id: Number(rid), points: Number(String(pts).replace(',', '.')) || 0 }));
      if (rows.length) await q(supabase.from('lineup_entries').insert(rows));
      setMsg(`Formazione di ${team.name} salvata.`);
      await loadRace(); reload();
    } catch (e) { setErr(e.message); }
  }

  const ledgerRows = computeRaceLedger({ race, stages: extra.stages, result: extra.result, leaderDays: extra.leaderDays, lineups: extra.lineups, teams, riders, settings });
  const saved = ledger.filter((l) => l.race_id === race.id);

  async function compute() {
    setErr(null); setMsg(null);
    try {
      await q(supabase.from('ledger').delete().eq('league_id', league.id).eq('race_id', race.id));
      if (ledgerRows.length) await q(supabase.from('ledger').insert(ledgerRows.map((r) => ({ ...r, league_id: league.id, season: league.season }))));
      setMsg('Premi e bonus registrati nella cassa delle squadre.');
      reload();
    } catch (e) { setErr(e.message); }
  }

  const ranking = teams.map((t) => ({ team_id: t.id, points: sum(extra.lineups.filter((l) => l.team_id === t.id), (l) => l.points) }));
  const prizes = distributePrizes(settings.montepremi?.[race.category] ?? 0, ranking, settings);
  const missing = [];
  if (!extra.stages.length) missing.push('le tappe non sono ancora state inserite');
  else if (extra.stages.some((s) => !s.winner_id && s.kind !== 'ttt')) missing.push('mancano alcuni vincitori di tappa');
  if (race.is_stage_race && !extra.result?.gc_winner_id) missing.push('mancano i vincitori delle maglie finali');
  if ((race.category === '1' || race.category === '2') && extra.result?.gc_winner_id && !extra.result?.gc_third_id) missing.push('manca il podio della classifica generale');

  return (
    <>
      <p><Link href={`/lega/${league.id}`}>← {league.name}</Link></p>
      <div className="hero">
        <h1>{race.name}</h1>
        <div>{CATEGORY_LABEL[race.category]} · montepremi {settings.montepremi?.[race.category]} cr · {race.is_stage_race ? `${extra.stages.length} tappe` : 'corsa di un giorno'} · {new Date(race.start_date).toLocaleDateString('it-IT')}</div>
      </div>
      {msg && <div className="alert ok">{msg}</div>}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Risultati della corsa</h3>
        {missing.length > 0 && <div className="alert warn">Attenzione: {missing.join(', ')}. I bonus collegati verranno calcolati quando l'amministratore li inserisce.</div>}
        {extra.stages.length > 0 && (
          <div className="small">
            {extra.stages.map((s) => (
              <span key={s.id} style={{ marginRight: 14 }}>
                {race.is_stage_race ? (s.number === 0 ? 'Prologo' : `T${s.number}`) : 'Vincitore'}{s.kind === 'itt' ? ' (crono)' : s.kind === 'ttt' ? ' (cronosquadre)' : ''}: <b>{s.winner_id ? name(s.winner_id) : '—'}</b>
              </span>
            ))}
          </div>
        )}
        {race.is_stage_race && extra.result && (
          <p className="small">Generale: <b>{name(extra.result.gc_winner_id)}</b>{extra.result.gc_second_id ? <> (2° {name(extra.result.gc_second_id)}, 3° {name(extra.result.gc_third_id)})</> : null} · Scalatori: <b>{name(extra.result.kom_winner_id)}</b> · Punti: <b>{name(extra.result.points_winner_id)}</b></p>
        )}
      </div>

      <h2>Classifica della lega in questa corsa</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Pos.</th><th>Squadra</th><th className="num">Punti</th><th className="num">Premio classifica</th><th className="num">Premi risultati</th><th className="num">Bonus</th><th className="num">Totale corsa</th></tr></thead>
          <tbody>
            {prizes.map((p) => {
              const t = teams.find((x) => x.id === p.team_id);
              const ris = sum(ledgerRows.filter((r) => r.team_id === p.team_id && r.kind === 'premio_risultato'), (r) => r.amount);
              const bonus = sum(ledgerRows.filter((r) => r.team_id === p.team_id && !['premio_corsa', 'premio_risultato'].includes(r.kind)), (r) => r.amount);
              return <tr key={p.team_id}><td>{p.position}{p.tie ? '=' : ''}</td><td>{t?.name}</td><td className="num">{fmt(p.points)}</td><td className="num">{fmt(p.amount)}</td><td className="num">{fmt(ris)}</td><td className="num">{fmt(bonus)}</td><td className="num"><b>{fmt(p.amount + ris + bonus)}</b></td></tr>;
            })}
          </tbody>
        </table>
      </div>
      {ledgerRows.some((r) => r.kind !== 'premio_corsa') && (
        <ul className="small">
          {ledgerRows.filter((r) => r.kind !== 'premio_corsa').map((r, i) => <li key={i}>{teams.find((t) => t.id === r.team_id)?.name}: +{fmt(r.amount)} cr · {r.note}</li>)}
        </ul>
      )}
      {isCommissioner && (
        <div className="row" style={{ margin: '12px 0 20px' }}>
          <button className="gold" onClick={compute}>{saved.length ? 'Ricalcola premi e bonus' : 'Registra premi e bonus'}</button>
          <span className="small muted">{saved.length ? 'Già registrati: ricalcolando si sostituiscono i movimenti di questa corsa.' : 'Fallo quando formazioni, punti e risultati sono completi.'}</span>
        </div>
      )}

      <h2>Formazioni e punti</h2>
      <p className="small muted">Fino a {max} corridori per squadra, scelti tra quelli in rosa. I punti sono quelli di Fantacycling per questa corsa.</p>
      {teams.map((t) => {
        const roster = contracts.filter((c) => c.team_id === t.id && (c.status === 'active' || extra.lineups.some((l) => l.rider_id === c.rider_id && l.team_id === t.id))).sort((a, b) => (a.riders?.name || '').localeCompare(b.riders?.name || ''));
        return <LineupEditor key={t.id + extra.lineups.length} team={t} roster={roster} existing={extra.lineups.filter((l) => l.team_id === t.id)} max={max} onSave={(sel) => saveLineup(t, sel)} readOnly={!isCommissioner} />;
      })}
    </>
  );
}

export default function Page() {
  return <Shell>{(ctx) => <Race {...ctx} />}</Shell>;
}

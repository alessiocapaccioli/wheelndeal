'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase, q } from '@/lib/supabase';
import { closeSeason, countWins } from '@/lib/calc';
import { COUNTRIES } from '@/lib/rules';
import { fmt, sum } from '@/lib/useLeague';
import Flag from '@/components/Flag';

export default function Season({ league, settings, teams, contracts, ledger, races, entries, isCommissioner, reload }) {
  const season = league.season;
  const [stages, setStages] = useState(null);
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [renew, setRenew] = useState({});
  const [choice, setChoice] = useState({});

  useEffect(() => {
    if (!races.length) { setStages([]); return; }
    q(supabase.from('stages').select('id, race_id, number, kind, winner_id').in('race_id', races.map((r) => r.id))).then(setStages).catch((e) => setErr(e.message));
  }, [races]);

  const closed = ledger.some((l) => !l.virtual && l.kind === 'stipendi' && l.season === season);
  const hasStart = (teamId) => ledger.some((l) => l.team_id === teamId && l.kind === 'cassa_iniziale');
  const missingStart = teams.filter((t) => !hasStart(t.id));

  const wins = useMemo(() => {
    if (!stages) return new Map();
    const stagesByRace = new Map();
    for (const s of stages) { if (!stagesByRace.has(s.race_id)) stagesByRace.set(s.race_id, []); stagesByRace.get(s.race_id).push(s); }
    const lineupsByRace = new Map();
    for (const e of entries) { if (!lineupsByRace.has(e.race_id)) lineupsByRace.set(e.race_id, []); lineupsByRace.get(e.race_id).push(e); }
    return new Map(teams.map((t) => [t.id, countWins(stagesByRace, lineupsByRace, t.id)]));
  }, [stages, entries, teams]);

  const seasonPoints = useMemo(() => {
    const m = new Map();
    for (const e of entries) m.set(e.rider_id, (m.get(e.rider_id) || 0) + Number(e.points || 0));
    return m;
  }, [entries]);

  async function giveStart() {
    setBusy(true); setErr(null);
    try {
      await q(supabase.from('ledger').insert(missingStart.map((t) => ({ league_id: league.id, team_id: t.id, season, kind: 'cassa_iniziale', amount: settings.cassa_iniziale, note: 'Cassa iniziale' }))));
      reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  async function setGoal(t, v) {
    try { await q(supabase.from('teams').update({ sponsor_goal_met: v }).eq('id', t.id)); reload(); } catch (e) { setErr(e.message); }
  }
  function doPreview() {
    setPreview(closeSeason({ teams, contracts, settings, season, seasonPoints }));
  }
  async function confirmClose() {
    if (!window.confirm(`Chiudere la stagione ${season}? Verranno registrati stipendi, costi e sponsor e aggiornati i contratti pluriennali.`)) return;
    setBusy(true); setErr(null);
    try {
      await q(supabase.from('ledger').insert(preview.ledger.map((r) => ({ ...r, league_id: league.id }))));
      for (const a of preview.adjustments) {
        const c = contracts.find((x) => x.id === a.contract_id);
        if (choice[a.contract_id] === 'svincola') {
          // svincolo senza penale: il contratto finisce con questa stagione
          await q(supabase.from('contracts').update({ status: 'expired', years: season - c.start_season + 1 }).eq('id', a.contract_id));
        } else {
          await q(supabase.from('contracts').update({ salary_current: a.a }).eq('id', a.contract_id));
        }
      }
      setPreview(null);
      reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  const riderName = (id) => contracts.find((c) => c.rider_id === id)?.riders?.name || `#${id}`;
  const teamName = (id) => teams.find((t) => t.id === id)?.name;
  const expiring = closed ? contracts.filter((c) => c.status === 'active' && !c.is_stagiaire && c.start_season + c.years - 1 === season) : [];
  const expiringInfo = closed ? closeSeason({ teams, contracts, settings, season, seasonPoints }).expiring : [];

  async function doRenew(c) {
    const info = expiringInfo.find((x) => x.contract_id === c.id);
    const r = renew[c.id] || {};
    const salary = Number(r.salary ?? info?.proposto ?? c.salary_current);
    const years = Number(r.years ?? 1);
    setErr(null);
    // un corridore può avere un solo contratto attivo: si chiude il vecchio e si apre il nuovo
    try {
      await q(supabase.from('contracts').update({ status: 'expired' }).eq('id', c.id));
      try {
        await q(supabase.from('contracts').insert({
          league_id: league.id, team_id: c.team_id, rider_id: c.rider_id, salary_initial: salary, salary_current: salary,
          start_season: season + 1, years, is_neopro: false, joined_window: 'inizio',
        }));
      } catch (e) {
        await q(supabase.from('contracts').update({ status: 'active' }).eq('id', c.id));
        throw e;
      }
      reload();
    } catch (e) { setErr(e.message); }
  }
  async function release(c) {
    try { await q(supabase.from('contracts').update({ status: 'expired' }).eq('id', c.id)); reload(); } catch (e) { setErr(e.message); }
  }
  async function nextSeason() {
    if (expiring.length && !window.confirm(`Ci sono ancora ${expiring.length} contratti in scadenza non decisi: verranno lasciati scadere. Continuare?`)) return;
    try {
      for (const c of expiring) await q(supabase.from('contracts').update({ status: 'expired' }).eq('id', c.id));
      await q(supabase.from('teams').update({ sponsor_goal_met: null }).eq('league_id', league.id));
      await q(supabase.from('leagues').update({ season: season + 1 }).eq('id', league.id));
      reload();
    } catch (e) { setErr(e.message); }
  }

  return (
    <>
      {err && <div className="alert err">{err}</div>}
      <div className="card">
        <h3 style={{ marginTop: 0 }}>1. Inizio stagione {season}</h3>
        {missingStart.length ? (
          <>
            <p className="small">Le squadre nuove ricevono la cassa iniziale di <b>{settings.cassa_iniziale} cr</b>. Le squadre che arrivano dalla stagione precedente ripartono dalla loro cassa.</p>
            <p className="small">Senza cassa iniziale: {missingStart.map((t) => t.name).join(', ')}</p>
            {isCommissioner && <button className="gold" disabled={busy} onClick={giveStart}>Assegna la cassa iniziale</button>}
          </>
        ) : <p className="small muted">Tutte le squadre hanno ricevuto la cassa iniziale.</p>}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>2. Obiettivi degli sponsor principali</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Squadra</th><th>Offerta</th><th>Obiettivo</th><th className="num">Vittorie</th><th>Raggiunto?</th></tr></thead>
            <tbody>
              {teams.map((t) => {
                const sp = settings.sponsor_principale[t.sponsor_offer];
                return (
                  <tr key={t.id}>
                    <td><Flag code={t.country} /> {t.name}</td>
                    <td>{t.sponsor_label || t.sponsor_brand} <span className="muted small">({t.sponsor_offer}, +{sp?.bonus || 0} cr)</span></td>
                    <td className="small">{sp?.obiettivo}</td>
                    <td className="num">{stages ? wins.get(t.id) : '…'}</td>
                    <td>
                      {t.sponsor_offer === 'prudente' ? <span className="muted small">—</span> : isCommissioner ? (
                        <select value={t.sponsor_goal_met === true ? 'si' : t.sponsor_goal_met === false ? 'no' : ''} onChange={(e) => setGoal(t, e.target.value === 'si' ? true : e.target.value === 'no' ? false : null)} disabled={closed}>
                          <option value="">da decidere</option><option value="si">Sì</option><option value="no">No</option>
                        </select>
                      ) : t.sponsor_goal_met ? 'Sì' : t.sponsor_goal_met === false ? 'No' : 'da decidere'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="small muted">Le vittorie contano tappe e corse in linea vinte da corridori schierati (escluse le cronosquadre). Il podio nei Grandi Giri lo verifica il commissario.</p>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>3. Chiusura della stagione {season}</h3>
        {closed ? <div className="alert ok">Stagione chiusa: stipendi, costi e sponsor sono stati registrati.</div> : (
          <>
            <p className="small">Registra stipendi, costi di gestione, sponsor fissi e bonus obiettivo, e aggiorna gli stipendi dei pluriennali in base al rendimento. Fallo dopo l'ultima corsa.</p>
            {isCommissioner && <button onClick={doPreview}>Anteprima chiusura</button>}
          </>
        )}
        {preview && (
          <>
            <h3>Movimenti di fine stagione</h3>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Squadra</th><th className="num">Entrate</th><th className="num">Uscite</th><th className="num">Saldo</th><th className="num">Cassa dopo</th></tr></thead>
                <tbody>
                  {teams.map((t) => {
                    const rows = preview.ledger.filter((r) => r.team_id === t.id);
                    const inc = sum(rows.filter((r) => r.amount > 0), (r) => r.amount);
                    const out = sum(rows.filter((r) => r.amount < 0), (r) => r.amount);
                    const cash = sum(ledger.filter((l) => !l.virtual && l.team_id === t.id), (l) => l.amount);
                    return <tr key={t.id}><td>{t.name}</td><td className="num pos">{fmt(inc)}</td><td className="num neg">{fmt(out)}</td><td className="num">{fmt(inc + out)}</td><td className="num"><b>{fmt(cash + inc + out)}</b></td></tr>;
                  })}
                </tbody>
              </table>
            </div>
            <h3>Adeguamenti dei pluriennali</h3>
            <p className="small muted">Solo per i corridori pagati meno di {settings.adeguamento.soglia} cr: aumento = punti ÷ (stipendio × {settings.adeguamento.divisore}). La squadra può rifiutare e svincolare il corridore senza penale.</p>
            {preview.adjustments.length ? (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Corridore</th><th>Squadra</th><th className="num">Punti</th><th className="num">Stipendio</th><th>Decisione</th></tr></thead>
                  <tbody>
                    {preview.adjustments.map((a) => (
                      <tr key={a.contract_id}>
                        <td>{riderName(a.rider_id)}</td><td>{teamName(a.team_id)}</td><td className="num">{fmt(a.punti)}</td>
                        <td className="num">{fmt(a.da)} → <b>{fmt(a.a)}</b></td>
                        <td>
                          <select value={choice[a.contract_id] || 'adegua'} onChange={(e) => setChoice({ ...choice, [a.contract_id]: e.target.value })}>
                            <option value="adegua">Adegua il contratto</option>
                            <option value="svincola">Svincola senza penale</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="small muted">Nessun adeguamento.</p>}
            <div className="row">
              <button className="gold" disabled={busy} onClick={confirmClose}>Conferma la chiusura</button>
              <button className="secondary" onClick={() => setPreview(null)}>Annulla</button>
            </div>
          </>
        )}
      </div>

      {closed && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>4. Contratti in scadenza e rinnovi</h3>
          {!expiring.length && <p className="small muted">Nessun contratto in scadenza da decidere.</p>}
          {expiring.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Corridore</th><th>Squadra</th><th className="num">Attuale</th><th className="num">Proposto</th><th>Anni</th>{isCommissioner && <th></th>}</tr></thead>
                <tbody>
                  {expiring.map((c) => {
                    const info = expiringInfo.find((x) => x.contract_id === c.id);
                    const r = renew[c.id] || {};
                    return (
                      <tr key={c.id}>
                        <td>{c.riders?.name}</td><td>{teamName(c.team_id)}</td><td className="num">{fmt(c.salary_current)}</td>
                        <td className="num"><input type="number" style={{ width: 80 }} value={r.salary ?? info?.proposto ?? ''} onChange={(e) => setRenew({ ...renew, [c.id]: { ...r, salary: e.target.value } })} disabled={!isCommissioner} /></td>
                        <td><select value={r.years ?? 1} onChange={(e) => setRenew({ ...renew, [c.id]: { ...r, years: e.target.value } })} disabled={!isCommissioner}><option>1</option><option>2</option><option>3</option></select></td>
                        {isCommissioner && <td className="row"><button className="gold" onClick={() => doRenew(c)}>Rinnova</button><button className="secondary" onClick={() => release(c)}>Lascia andare</button></td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="small muted">Il rinnovo parte dallo stipendio attuale: modificalo se all'asta di inizio stagione è stato concordato un importo diverso. "Lascia andare" rimette il corridore tra gli svincolati.</p>
          {isCommissioner && <button onClick={nextSeason}>Passa alla stagione {season + 1}</button>}
        </div>
      )}
    </>
  );
}

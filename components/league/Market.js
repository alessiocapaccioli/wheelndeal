'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase, q } from '@/lib/supabase';
import { readTable, findCol, norm, toNumber, yes, fetchAll, downloadCsv } from '@/lib/excel';
import { validateRoster } from '@/lib/calc';
import { COUNTRIES, WINDOWS } from '@/lib/rules';
import { fmt } from '@/lib/useLeague';

const WINDOW_BY_NAME = { inizio: 'inizio', giro: 'giro', tour: 'tour', vuelta: 'vuelta', '': 'inizio' };

export default function Market({ league, settings, teams, contracts, isCommissioner, reload }) {
  const [riders, setRiders] = useState(null);
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState({ team_id: '', rider: '', salary: 1, years: 1, is_neopro: false, is_stagiaire: false, joined_window: 'inizio' });

  useEffect(() => { fetchAll('riders', 'id,name,nationality,birth_date,pro_team').then(setRiders).catch((e) => setErr(e.message)); }, []);
  const ridersById = useMemo(() => new Map((riders || []).map((r) => [r.id, r])), [riders]);
  const ridersByName = useMemo(() => {
    const m = new Map();
    for (const r of riders || []) {
      m.set(norm(r.name), r);
      // anche "Cognome Nome" / "Nome Cognome"
      const parts = norm(r.name).split(' ');
      if (parts.length >= 2) m.set([...parts.slice(1), parts[0]].join(' '), r);
    }
    return m;
  }, [riders]);
  const teamsByName = useMemo(() => new Map(teams.map((t) => [norm(t.name), t])), [teams]);
  const activeRiderIds = new Set(contracts.filter((c) => c.status === 'active').map((c) => c.rider_id));

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null); setMsg(null);
    try {
      const { headers, rows } = await readTable(file);
      const col = {
        team: findCol(headers, ['squadra', 'team']),
        rider: findCol(headers, ['corridore', 'nome', 'rider', 'ciclista']),
        salary: findCol(headers, ['stipendio', 'ingaggio', 'prezzo', 'crediti']),
        years: findCol(headers, ['anni', 'durata', 'anni contratto']),
        neopro: findCol(headers, ['neopro', 'neoprofessionista']),
        stag: findCol(headers, ['stagista']),
        window: findCol(headers, ['finestra']),
      };
      if (col.team < 0 || col.rider < 0 || col.salary < 0) throw new Error('Nel file servono almeno le colonne Squadra, Corridore e Stipendio.');
      const seen = new Set();
      const list = rows.map((r, i) => {
        const team = teamsByName.get(norm(r[col.team]));
        const rider = ridersByName.get(norm(r[col.rider]));
        const salary = toNumber(r[col.salary]);
        const years = col.years >= 0 ? toNumber(r[col.years]) ?? 1 : 1;
        const win = WINDOW_BY_NAME[norm(col.window >= 0 ? r[col.window] : '')] ?? 'inizio';
        const problems = [];
        if (!team) problems.push(`squadra "${r[col.team]}" non trovata`);
        if (!rider) problems.push(`corridore "${r[col.rider]}" non trovato nell'elenco`);
        if (salary == null || salary < (settings.stipendio_minimo ?? 1)) problems.push('stipendio mancante o sotto il minimo');
        if (![1, 2, 3].includes(years)) problems.push('anni deve essere 1, 2 o 3');
        if (rider && activeRiderIds.has(rider.id)) problems.push('ha già un contratto in questa lega');
        if (rider && seen.has(rider.id)) problems.push('ripetuto nel file');
        if (rider) seen.add(rider.id);
        return {
          line: i + 2, raw: r, team, rider, salary, years, problems,
          is_neopro: col.neopro >= 0 && yes(r[col.neopro]),
          is_stagiaire: col.stag >= 0 && yes(r[col.stag]),
          joined_window: win,
        };
      });
      setPreview(list);
    } catch (e2) { setErr(e2.message); }
    e.target.value = '';
  }

  async function importRows() {
    const ok = preview.filter((p) => !p.problems.length);
    setBusy(true); setErr(null);
    try {
      await q(supabase.from('contracts').insert(ok.map((p) => ({
        league_id: league.id, team_id: p.team.id, rider_id: p.rider.id,
        salary_initial: p.salary, salary_current: p.salary, start_season: league.season,
        years: p.is_neopro ? 2 : p.years, is_neopro: p.is_neopro, is_stagiaire: p.is_stagiaire, joined_window: p.joined_window,
      }))));
      setMsg(`Importati ${ok.length} contratti.`);
      setPreview(null);
      reload();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  async function addManual(e) {
    e.preventDefault(); setErr(null);
    const rider = ridersByName.get(norm(manual.rider));
    if (!rider) return setErr('Corridore non trovato: scegli un nome dall\'elenco.');
    try {
      await q(supabase.from('contracts').insert({
        league_id: league.id, team_id: manual.team_id, rider_id: rider.id,
        salary_initial: Number(manual.salary), salary_current: Number(manual.salary), start_season: league.season,
        years: manual.is_neopro ? 2 : Number(manual.years), is_neopro: manual.is_neopro, is_stagiaire: manual.is_stagiaire, joined_window: manual.joined_window,
      }));
      setManual({ ...manual, rider: '' });
      setMsg(`${rider.name} aggiunto.`);
      reload();
    } catch (e2) { setErr(e2.message.includes('one_active_contract') ? 'Questo corridore ha già un contratto nella lega.' : e2.message); }
  }

  async function cut(c) {
    const tagli = contracts.filter((x) => x.team_id === c.team_id && x.status === 'cut' && x.cut_season === league.season).length;
    if (tagli >= settings.tagli_max_stagione) return setErr(`Questa squadra ha già fatto ${tagli} tagli in stagione (massimo ${settings.tagli_max_stagione}).`);
    const win = window.prompt('In quale finestra avviene il taglio? Scrivi: giro, tour o vuelta', 'giro');
    if (!win || !['giro', 'tour', 'vuelta'].includes(win.trim().toLowerCase())) return;
    try {
      await q(supabase.from('contracts').update({ status: 'cut', cut_season: league.season, cut_window: win.trim().toLowerCase() }).eq('id', c.id));
      reload();
    } catch (e) { setErr(e.message); }
  }
  async function remove(c) {
    if (!window.confirm(`Eliminare del tutto il contratto di ${c.riders?.name}? Usalo solo per correggere un errore di inserimento.`)) return;
    try { await q(supabase.from('contracts').delete().eq('id', c.id)); reload(); } catch (e) { setErr(e.message); }
  }

  return (
    <>
      {err && <div className="alert err">{err}</div>}
      {msg && <div className="alert ok">{msg}</div>}
      {isCommissioner && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Importa le rose da Excel</h3>
          <p className="small muted">
            Colonne: <b>Squadra</b>, <b>Corridore</b>, <b>Stipendio</b>, <b>Anni</b> (1, 2 o 3), <b>Neopro</b> (SI/NO), <b>Stagista</b> (SI/NO), <b>Finestra</b> (inizio, giro, tour, vuelta).
            Le squadre devono essere già create e i corridori presenti nell'elenco dei corridori. I nomi si confrontano senza badare a maiuscole e accenti.
          </p>
          <div className="row">
            <input type="file" accept=".xlsx,.csv" onChange={onFile} disabled={!riders} />
            <button type="button" className="secondary" onClick={() => downloadCsv('modello_rose.csv', [
              ['Squadra', 'Corridore', 'Stipendio', 'Anni', 'Neopro', 'Stagista', 'Finestra'],
              [teams[0]?.name || 'Etrusca Energia - Colnago', 'Nome Corridore', 25, 2, 'NO', 'NO', 'inizio'],
            ])}>Scarica il modello</button>
            {!riders && <span className="muted small">Carico l'elenco dei corridori…</span>}
          </div>
          {preview && (
            <>
              <p><b>{preview.filter((p) => !p.problems.length).length}</b> righe pronte, <b>{preview.filter((p) => p.problems.length).length}</b> con problemi.</p>
              <div className="table-wrap" style={{ maxHeight: 380 }}>
                <table>
                  <thead><tr><th>Riga</th><th>Squadra</th><th>Corridore</th><th className="num">Stipendio</th><th className="num">Anni</th><th>Note</th></tr></thead>
                  <tbody>
                    {preview.map((p) => (
                      <tr key={p.line}>
                        <td>{p.line}</td><td>{p.team?.name || p.raw[0]}</td><td>{p.rider?.name || '—'}</td>
                        <td className="num">{p.salary}</td><td className="num">{p.years}</td>
                        <td>{p.problems.length ? <span className="neg small">{p.problems.join('; ')}</span> : <span className="badge green">OK</span>}{p.is_neopro && ' neopro'}{p.is_stagiaire && ' stagista'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="gold" disabled={busy || !preview.some((p) => !p.problems.length)} onClick={importRows}>Importa le righe pronte</button>
                <button className="secondary" onClick={() => setPreview(null)}>Annulla</button>
              </div>
            </>
          )}
        </div>
      )}

      {isCommissioner && (
        <form className="card" onSubmit={addManual}>
          <h3 style={{ marginTop: 0 }}>Aggiungi un contratto</h3>
          <div className="form">
            <label>Squadra
              <select value={manual.team_id} onChange={(e) => setManual({ ...manual, team_id: e.target.value })} required>
                <option value="">— scegli —</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
            <label>Corridore
              <input list="riders-list" value={manual.rider} onChange={(e) => setManual({ ...manual, rider: e.target.value })} placeholder="Scrivi il nome…" required />
            </label>
            <label>Stipendio<input type="number" min={settings.stipendio_minimo ?? 1} step="0.5" value={manual.salary} onChange={(e) => setManual({ ...manual, salary: e.target.value })} /></label>
            <label>Anni
              <select value={manual.years} onChange={(e) => setManual({ ...manual, years: e.target.value })} disabled={manual.is_neopro}>
                <option value={1}>1</option><option value={2}>2</option><option value={3}>3</option>
              </select>
            </label>
            <label>Finestra
              <select value={manual.joined_window} onChange={(e) => setManual({ ...manual, joined_window: e.target.value })}>
                {Object.entries(WINDOWS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={manual.is_neopro} onChange={(e) => setManual({ ...manual, is_neopro: e.target.checked })} /> Neopro (2 anni)</label>
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={manual.is_stagiaire} onChange={(e) => setManual({ ...manual, is_stagiaire: e.target.checked })} /> Stagista</label>
            <button className="gold">Aggiungi</button>
          </div>
          <datalist id="riders-list">
            {(riders || []).filter((r) => !activeRiderIds.has(r.id)).map((r) => <option key={r.id} value={r.name}>{r.pro_team || ''}</option>)}
          </datalist>
        </form>
      )}

      {teams.map((t) => {
        const mine = contracts.filter((c) => c.team_id === t.id).sort((a, b) => (a.status === b.status ? 0 : a.status === 'active' ? -1 : 1) || b.salary_current - a.salary_current);
        const v = validateRoster(mine, ridersById, settings, league.season);
        const coeff = settings.nazioni[t.country]?.coeff ?? 1;
        return (
          <div key={t.id} className="card">
            <div className="row">
              <span className="flag">{COUNTRIES[t.country]?.flag}</span><h3 style={{ margin: 0 }}>{t.name}</h3>
              <span className="badge">{v.n} corridori</span><span className="badge">{v.under25} under 25</span>
              <span className="badge gold">Monte ingaggi {fmt(mine.filter((c) => c.status === 'active' && !c.is_stagiaire).reduce((s, c) => s + Number(c.salary_current), 0) * coeff)} cr</span>
            </div>
            {riders && v.issues.map((i) => <div key={i} className="alert warn">{i}</div>)}
            {mine.length > 0 && (
              <div className="table-wrap" style={{ marginTop: 8 }}>
                <table>
                  <thead><tr><th>Corridore</th><th className="num">Stipendio</th><th>Contratto</th><th>Note</th>{isCommissioner && <th></th>}</tr></thead>
                  <tbody>
                    {mine.map((c) => (
                      <tr key={c.id} style={c.status !== 'active' ? { opacity: 0.55 } : null}>
                        <td>{c.riders?.name} <span className="muted small">{c.riders?.nationality}</span></td>
                        <td className="num">{fmt(c.salary_current)}{Number(c.salary_current) !== Number(c.salary_initial) && <span className="muted small"> (era {fmt(c.salary_initial)})</span>}</td>
                        <td>{c.start_season}–{c.start_season + c.years - 1}</td>
                        <td className="small">
                          {c.is_neopro && <span className="badge">neopro</span>} {c.is_stagiaire && <span className="badge">stagista</span>}
                          {c.status === 'cut' && <span className="badge red">tagliato {c.cut_season} ({c.cut_window})</span>}
                          {c.status === 'expired' && <span className="badge">scaduto</span>}
                          {c.joined_window && c.joined_window !== 'inizio' && <span className="muted"> arrivato: {WINDOWS[c.joined_window]}</span>}
                        </td>
                        {isCommissioner && (
                          <td className="row" style={{ justifyContent: 'flex-end' }}>
                            {c.status === 'active' && <button className="secondary" onClick={() => cut(c)}>Taglia</button>}
                            <button className="secondary" onClick={() => remove(c)} title="Elimina (correzione errori)">✕</button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

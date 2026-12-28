'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase, q } from '@/lib/supabase';
import { readTable, findCol, norm, toNumber, yes, fetchAll, downloadCsv } from '@/lib/excel';
import { buildTestRosters } from '@/lib/testRosters';
import { ridersCsv } from '@/lib/ridersCsv';
import { validateRoster, plannedSpend } from '@/lib/calc';
import { COUNTRIES, WINDOWS } from '@/lib/rules';
import { fmt, teamCash } from '@/lib/useLeague';
import Flag from '@/components/Flag';

const round2 = (n) => Math.round(n * 100) / 100;

const WINDOW_BY_NAME = { inizio: 'inizio', giro: 'giro', tour: 'tour', vuelta: 'vuelta', '': 'inizio' };

export default function Market({ league, settings, teams, contracts, ledger, isCommissioner, reload, userId, myTeam }) {
  const canManage = isCommissioner || (league.market_open && !!myTeam);
  const canEditTeam = (t) => isCommissioner || (league.market_open && t.manager_id === userId);
  const [riders, setRiders] = useState(null);
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState({ team_id: '', rider: '', salary: 1, years: 1, is_neopro: false, is_stagiaire: false, joined_window: league.market_window || 'inizio' });

  useEffect(() => { fetchAll('riders', 'id,name,nationality,birth_date,pro_team,fc_price,first_pro_season').then(setRiders).catch((e) => setErr(e.message)); }, []);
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
  // rescissione consensuale: il corridore non può tornare alla vecchia squadra in questa stagione e nella successiva
  const blockedReturn = (riderId, teamId) => contracts.some((c) => c.rider_id === riderId && c.team_id === teamId && c.status === 'released' && c.cut_season >= league.season - 1);
  const [resc, setResc] = useState({ contract_id: '', team_id: '', salary: '', years: 2, indennizzo: 0 });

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
        if (rider && team && blockedReturn(rider.id, team.id)) problems.push('non può tornare alla squadra con cui ha rescisso');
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
    const teamId = isCommissioner ? manual.team_id : myTeam?.id;
    if (!teamId) return setErr('Scegli la squadra.');
    const team = teams.find((t) => t.id === teamId);
    if (blockedReturn(rider.id, teamId)) return setErr(`${rider.name} ha rescisso con ${team.name}: non può tornarci in questa stagione né nella prossima.`);
    const coeff = settings.nazioni[team.country]?.coeff ?? 1;
    const win = isCommissioner ? manual.joined_window : league.market_window;
    const costo = Number(manual.salary) * (settings.pro_rata_finestre?.[win] ?? 1) * coeff;
    const margine = teamCash(ledger, teamId); // stipendi e gestione dell'anno sono già scalati
    if (!isCommissioner && costo > margine) return setErr(`Crediti insufficienti: questo ingaggio costa ${fmt(costo)} cr quest'anno, la cassa disponibile è ${fmt(margine)} cr.`);
    try {
      await q(supabase.from('contracts').insert({
        league_id: league.id, team_id: teamId, rider_id: rider.id,
        salary_initial: Number(manual.salary), salary_current: Number(manual.salary), start_season: league.season,
        years: manual.is_neopro ? 2 : Number(manual.years), is_neopro: manual.is_neopro, is_stagiaire: isCommissioner && manual.is_stagiaire, joined_window: win,
      }));
      setManual({ ...manual, rider: '' });
      setMsg(`${rider.name} aggiunto.`);
      reload();
    } catch (e2) { setErr(e2.message.includes('one_active_contract') ? 'Questo corridore ha già un contratto nella lega.' : e2.message); }
  }

  async function cut(c) {
    const tagli = contracts.filter((x) => x.team_id === c.team_id && x.status === 'cut' && x.cut_season === league.season).length;
    if (tagli >= settings.tagli_max_stagione) return setErr(`Questa squadra ha già fatto ${tagli} tagli in stagione (massimo ${settings.tagli_max_stagione}).`);
    if (!window.confirm(`Tagliare ${c.riders?.name}? Lo stipendio di quest'anno resta da pagare, e degli anni successivi si paga il ${Math.round((settings.taglio_quota_anni_successivi ?? 0.5) * 100)}%.`)) return;
    const win = league.market_window === 'inizio' ? 'giro' : league.market_window;
    try {
      await q(supabase.from('contracts').update({ status: 'cut', cut_season: league.season, cut_window: win }).eq('id', c.id));
      reload();
    } catch (e) { setErr(e.message); }
  }
  async function rescind(e) {
    e.preventDefault(); setErr(null); setMsg(null);
    const c = contracts.find((x) => String(x.id) === String(resc.contract_id));
    const to = teams.find((t) => t.id === resc.team_id);
    if (!c || !to) return setErr('Scegli il contratto e la squadra che prende il corridore.');
    if (to.id === c.team_id) return setErr('La squadra che prende il corridore deve essere diversa.');
    const from = teams.find((t) => t.id === c.team_id);
    const salary = Number(resc.salary || c.salary_current);
    if (salary < Number(c.salary_current)) return setErr(`Il nuovo stipendio deve essere almeno quello attuale (${fmt(c.salary_current)} cr).`);
    const win = league.market_window || 'inizio';
    const f = settings.pro_rata_finestre?.[win] ?? 1;
    const coeffTo = settings.nazioni[to.country]?.coeff ?? 1;
    const coeffFrom = settings.nazioni[from.country]?.coeff ?? 1;
    const ind = Number(resc.indennizzo) || 0;
    const costo = round2(salary * f * coeffTo);
    const cassaB = teamCash(ledger, to.id);
    if (costo + ind > cassaB) return setErr(`${to.name} non ha crediti sufficienti: servono ${fmt(costo + ind)} cr (contratto ${fmt(costo)} + indennizzo ${fmt(ind)}), la cassa disponibile è ${fmt(cassaB)} cr.`);
    const rosaA = contracts.filter((x) => x.team_id === from.id && x.status === 'active' && !x.is_stagiaire).length;
    if (rosaA - 1 < settings.rosa_min) return setErr(`${from.name} scenderebbe a ${rosaA - 1} corridori: prima deve prendere un sostituto (minimo ${settings.rosa_min}).`);
    const rosaB = validateRoster(contracts.filter((x) => x.team_id === to.id), ridersById, settings, league.season);
    if (rosaB.n + 1 > rosaB.max) return setErr(`${to.name} ha la rosa piena (${rosaB.n} su ${rosaB.max}).`);
    const risparmio = round2(Number(c.salary_current) * f * coeffFrom);
    if (!window.confirm(`Rescissione consensuale di ${c.riders?.name}: da ${from.name} a ${to.name} con un nuovo contratto di ${salary} cr per ${resc.years} anni.\n${from.name} non paga penali e recupera ${fmt(risparmio)} cr di quest'anno; ${to.name} paga ${fmt(costo)} cr quest'anno${ind ? ` e ${fmt(ind)} cr di indennizzo` : ''}. Confermi?`)) return;
    setBusy(true);
    try {
      await q(supabase.from('contracts').update({ status: 'released', cut_season: league.season, cut_window: win === 'inizio' ? null : win, released_to: to.id }).eq('id', c.id));
      await q(supabase.from('contracts').insert({
        league_id: league.id, team_id: to.id, rider_id: c.rider_id, salary_initial: salary, salary_current: salary,
        start_season: league.season, years: Number(resc.years), is_neopro: false, is_stagiaire: false, joined_window: win,
      }));
      if (ind > 0) {
        const note = `Indennizzo per la rescissione di ${c.riders?.name}`;
        await q(supabase.from('ledger').insert([
          { league_id: league.id, team_id: from.id, season: league.season, kind: 'indennizzo', amount: ind, note: `${note} (da ${to.name})` },
          { league_id: league.id, team_id: to.id, season: league.season, kind: 'indennizzo', amount: -ind, note: `${note} (a ${from.name})` },
        ]));
      }
      setResc({ contract_id: '', team_id: '', salary: '', years: 2, indennizzo: 0 });
      setMsg(`${c.riders?.name} passa a ${to.name}.`);
      reload();
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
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
            <button type="button" className="secondary" disabled={!riders} onClick={() => downloadCsv('elenco_corridori.csv', ridersCsv(riders))}>Scarica l'elenco corridori</button>
            <button type="button" className="secondary" disabled={!riders || !teams.length} onClick={() => downloadCsv(`rose_di_prova_${league.season}.csv`, buildTestRosters({
              teams, riders, settings, season: league.season,
              takenIds: new Set(contracts.filter((c) => c.status === 'active').map((c) => c.rider_id)),
            }))}>Scarica rose di prova</button>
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

      <div className={`alert ${league.market_open ? 'ok' : 'warn'}`}>
        {league.market_open ? `Mercato aperto · ${WINDOWS[league.market_window]}. ` : 'Mercato chiuso. '}
        {isCommissioner ? 'Tu come commissario puoi sempre modificare tutte le rose.' : league.market_open ? (myTeam ? 'Puoi aggiungere e tagliare i corridori della tua squadra.' : 'Crea prima la tua squadra nella scheda Squadre.') : 'Le rose si possono modificare quando il commissario apre il mercato.'}
      </div>
      {!isCommissioner && (
        <div className="row" style={{ marginBottom: 12 }}>
          <button type="button" className="secondary" disabled={!riders} onClick={() => downloadCsv('elenco_corridori.csv', ridersCsv(riders))}>Scarica l'elenco corridori</button>
          <span className="small muted">Nome, squadra, nazionalità, data di nascita, quotazione e prima stagione da pro: utile per preparare l'asta.</span>
        </div>
      )}
      {canManage && (
        <form className="card" onSubmit={addManual}>
          <h3 style={{ marginTop: 0 }}>{isCommissioner ? 'Aggiungi un contratto' : `Ingaggia un corridore per ${myTeam?.name}`}</h3>
          {!isCommissioner && <p className="small muted">Inserisci lo stipendio concordato all'asta. Tutti i movimenti sono visibili agli altri manager e il commissario può correggerli.</p>}
          <div className="form">
            {isCommissioner && <label>Squadra
              <select value={manual.team_id} onChange={(e) => setManual({ ...manual, team_id: e.target.value })} required>
                <option value="">— scegli —</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>}
            <label>Corridore
              <input list="riders-list" value={manual.rider} onChange={(e) => { const r = ridersByName.get(norm(e.target.value)); setManual({ ...manual, rider: e.target.value, ...(r ? { is_neopro: r.first_pro_season === league.season } : {}) }); }} placeholder="Scrivi il nome…" required />
            </label>
            <label>Stipendio<input type="number" min={settings.stipendio_minimo ?? 1} step="0.5" value={manual.salary} onChange={(e) => setManual({ ...manual, salary: e.target.value })} /></label>
            <label>Anni
              <select value={manual.years} onChange={(e) => setManual({ ...manual, years: e.target.value })} disabled={manual.is_neopro}>
                <option value={1}>1</option><option value={2}>2</option><option value={3}>3</option>
              </select>
            </label>
            {isCommissioner && <label>Finestra
              <select value={manual.joined_window} onChange={(e) => setManual({ ...manual, joined_window: e.target.value })}>
                {Object.entries(WINDOWS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>}
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={manual.is_neopro} onChange={(e) => setManual({ ...manual, is_neopro: e.target.checked })} /> Neopro (2 anni)</label>
            {isCommissioner && <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={manual.is_stagiaire} onChange={(e) => setManual({ ...manual, is_stagiaire: e.target.checked })} /> Stagista</label>}
            <button className="gold">Aggiungi</button>
          </div>
          <datalist id="riders-list">
            {(riders || []).filter((r) => !activeRiderIds.has(r.id)).map((r) => <option key={r.id} value={r.name}>{r.pro_team || ''}</option>)}
          </datalist>
        </form>
      )}
      {isCommissioner && (() => {
        const multi = contracts.filter((c) => c.status === 'active' && !c.is_stagiaire && c.start_season + c.years - 1 > league.season)
          .sort((a, b) => (a.riders?.name || '').localeCompare(b.riders?.name || ''));
        const sel = multi.find((c) => String(c.id) === String(resc.contract_id));
        return (
          <form className="card" onSubmit={rescind}>
            <h3 style={{ marginTop: 0 }}>Rescissione consensuale</h3>
            <p className="small muted">
              Un corridore con contratto pluriennale passa a un'altra squadra con un contratto nuovo. La vecchia squadra non paga penali e recupera la parte di stipendio
              che resta della stagione; la nuova paga la stessa parte (pro-rata della finestra). Il nuovo stipendio deve essere almeno quello attuale e il corridore
              non può tornare alla vecchia squadra in questa stagione né nella prossima. L'indennizzo, facoltativo, va dalla nuova squadra alla vecchia.
            </p>
            <div className="form">
              <label>Corridore (contratto pluriennale)
                <select value={resc.contract_id} onChange={(e) => { const c = multi.find((x) => String(x.id) === e.target.value); setResc({ ...resc, contract_id: e.target.value, salary: c ? c.salary_current : '' }); }} required>
                  <option value="">— scegli —</option>
                  {multi.map((c) => <option key={c.id} value={c.id}>{c.riders?.name} · {teams.find((t) => t.id === c.team_id)?.name} · {fmt(c.salary_current)} cr fino al {c.start_season + c.years - 1}</option>)}
                </select>
              </label>
              <label>Nuova squadra
                <select value={resc.team_id} onChange={(e) => setResc({ ...resc, team_id: e.target.value })} required>
                  <option value="">— scegli —</option>
                  {teams.filter((t) => t.id !== sel?.team_id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
              <label>Nuovo stipendio<input type="number" step="0.5" min={sel ? sel.salary_current : 1} value={resc.salary} onChange={(e) => setResc({ ...resc, salary: e.target.value })} /></label>
              <label>Anni
                <select value={resc.years} onChange={(e) => setResc({ ...resc, years: e.target.value })}>
                  <option value={1}>1</option><option value={2}>2</option><option value={3}>3</option>
                </select>
              </label>
              <label>Indennizzo (cr)<input type="number" min={0} step="0.5" value={resc.indennizzo} onChange={(e) => setResc({ ...resc, indennizzo: e.target.value })} /></label>
              <button className="gold" disabled={busy}>Registra</button>
            </div>
          </form>
        );
      })()}

      {teams.map((t) => {
        const mine = contracts.filter((c) => c.team_id === t.id).sort((a, b) => (a.status === b.status ? 0 : a.status === 'active' ? -1 : 1) || b.salary_current - a.salary_current);
        const v = validateRoster(mine, ridersById, settings, league.season);
        const coeff = settings.nazioni[t.country]?.coeff ?? 1;
        return (
          <div key={t.id} className="card">
            <div className="row">
              <Flag code={t.country} size={18} /><h3 style={{ margin: 0 }}>{t.name}</h3>
              <span className="badge">{v.n} corridori</span><span className="badge">{v.under25} under 25</span>
              <span className="badge gold">Monte ingaggi {fmt(mine.filter((c) => c.status === 'active' && !c.is_stagiaire).reduce((s, c) => s + Number(c.salary_current), 0) * coeff)} cr</span>
            </div>
            {riders && v.issues.map((i) => <div key={i} className="alert warn">{i}</div>)}
            {mine.length > 0 && (
              <div className="table-wrap" style={{ marginTop: 8 }}>
                <table>
                  <thead><tr><th>Corridore</th><th className="num">Stipendio</th><th>Contratto</th><th>Note</th>{canEditTeam(t) && <th></th>}</tr></thead>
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
                          {c.status === 'released' && <span className="badge">rescissione consensuale {c.cut_season} → {teams.find((x) => x.id === c.released_to)?.name || 'altra squadra'}</span>}
                          {c.joined_window && c.joined_window !== 'inizio' && <span className="muted"> arrivato: {WINDOWS[c.joined_window]}</span>}
                        </td>
                        {canEditTeam(t) && (
                          <td className="row" style={{ justifyContent: 'flex-end' }}>
                            {c.status === 'active' && <button className="secondary" onClick={() => cut(c)}>Taglia</button>}
                            {isCommissioner && <button className="secondary" onClick={() => remove(c)} title="Elimina (correzione errori)">✕</button>}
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

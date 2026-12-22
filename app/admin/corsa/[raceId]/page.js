'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import { supabase, q } from '@/lib/supabase';
import { fetchAll, norm } from '@/lib/excel';
import { CATEGORY_LABEL } from '@/lib/rules';

function RiderInput({ value, onChange, byId }) {
  const [text, setText] = useState(value ? byId.get(value)?.name || '' : '');
  // aggiorna il testo solo quando arriva un corridore valido (non cancella mentre si scrive)
  useEffect(() => { if (value && byId.get(value)) setText(byId.get(value).name); }, [value, byId]);
  return <input list="admin-riders" value={text} placeholder="—" onChange={(e) => { setText(e.target.value); onChange(e.target.value); }} style={{ width: '100%' }} />;
}

function AdminRace({ profile }) {
  const { raceId } = useParams();
  const [race, setRace] = useState(null);
  const [stages, setStages] = useState([]);
  const [result, setResult] = useState({ gc_winner_id: null, gc_second_id: null, gc_third_id: null, kom_winner_id: null, points_winner_id: null });
  const [leaders, setLeaders] = useState({});
  const [riders, setRiders] = useState([]);
  const [nStages, setNStages] = useState(21);
  const [prologue, setPrologue] = useState(false);
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState(null);

  const byId = useMemo(() => new Map(riders.map((r) => [r.id, r])), [riders]);
  const byName = useMemo(() => new Map(riders.map((r) => [norm(r.name), r.id])), [riders]);
  const idOf = (text) => (text ? byName.get(norm(text)) ?? null : null);

  const load = useCallback(async () => {
    const r = await q(supabase.from('races').select('*').eq('id', raceId).single());
    const st = await q(supabase.from('stages').select('*').eq('race_id', raceId).order('number'));
    const res = await q(supabase.from('race_results').select('*').eq('race_id', raceId));
    const ld = st.length ? await q(supabase.from('leader_days').select('*').in('stage_id', st.map((s) => s.id))) : [];
    setRace(r); setStages(st);
    setResult(res[0] || { gc_winner_id: null, gc_second_id: null, gc_third_id: null, kom_winner_id: null, points_winner_id: null });
    setLeaders(Object.fromEntries(ld.map((d) => [d.stage_id, d.rider_id])));
  }, [raceId]);

  useEffect(() => {
    load().catch((e) => setErr(e.message));
    fetchAll('riders', 'id,name,pro_team').then(setRiders).catch((e) => setErr(e.message));
  }, [load]);

  if (!profile) return <div className="muted">Caricamento…</div>;
  if (!profile.is_admin) return <div className="alert err">Pagina riservata all'amministratore del sito.</div>;
  if (!race) return <div className="muted">{err || 'Caricamento…'}</div>;

  async function saveRace() {
    setErr(null); setMsg(null);
    try {
      await q(supabase.from('races').update({ name: race.name, category: race.category, country: race.country.toUpperCase(), start_date: race.start_date, is_stage_race: race.is_stage_race }).eq('id', race.id));
      setMsg('Corsa salvata.');
    } catch (e) { setErr(e.message); }
  }
  async function generate() {
    if (stages.length && !window.confirm('Esistono già delle tappe: verranno aggiunte solo quelle mancanti. Continuare?')) return;
    const rows = [];
    const start = new Date(race.start_date);
    let day = 0;
    if (prologue) rows.push({ race_id: race.id, number: 0, kind: 'itt', stage_date: new Date(start.getTime()).toISOString().slice(0, 10) }), day++;
    for (let i = 1; i <= Number(nStages); i++, day++) rows.push({ race_id: race.id, number: i, kind: 'road', stage_date: new Date(start.getTime() + day * 86400000).toISOString().slice(0, 10) });
    try {
      await q(supabase.from('stages').upsert(rows, { onConflict: 'race_id,number', ignoreDuplicates: true }));
      await load();
    } catch (e) { setErr(e.message); }
  }
  async function saveAll() {
    setErr(null); setMsg(null);
    try {
      for (const s of stages) {
        await q(supabase.from('stages').update({ kind: s.kind, winner_id: s.winner_id, stage_date: s.stage_date }).eq('id', s.id));
      }
      if (race.is_stage_race) {
        await q(supabase.from('race_results').upsert({ race_id: race.id, ...result }, { onConflict: 'race_id' }));
        const ids = stages.map((s) => s.id);
        if (ids.length) await q(supabase.from('leader_days').delete().in('stage_id', ids));
        const ld = Object.entries(leaders).filter(([, rid]) => rid).map(([sid, rid]) => ({ stage_id: Number(sid), rider_id: rid }));
        if (ld.length) await q(supabase.from('leader_days').insert(ld));
      }
      setMsg('Risultati salvati. Nelle leghe, il commissario può ora registrare premi e bonus della corsa.');
      await load();
    } catch (e) { setErr(e.message); }
  }
  async function delStage(s) {
    if (!window.confirm(`Eliminare la tappa ${s.number}?`)) return;
    try { await q(supabase.from('stages').delete().eq('id', s.id)); await load(); } catch (e) { setErr(e.message); }
  }

  const setStage = (id, patch) => setStages(stages.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  return (
    <>
      <p><Link href="/admin">← Corridori e corse</Link></p>
      <h1>{race.name} <span className="muted" style={{ fontSize: 16 }}>{race.season}</span></h1>
      {err && <div className="alert err">{err}</div>}
      {msg && <div className="alert ok">{msg}</div>}
      <div className="card">
        <div className="form">
          <label>Nome<input value={race.name} onChange={(e) => setRace({ ...race, name: e.target.value })} /></label>
          <label>Categoria
            <select value={race.category} onChange={(e) => setRace({ ...race, category: e.target.value })}>
              {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Paese<input maxLength={2} value={race.country} onChange={(e) => setRace({ ...race, country: e.target.value })} /></label>
          <label>Data<input type="date" value={race.start_date} onChange={(e) => setRace({ ...race, start_date: e.target.value })} /></label>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={race.is_stage_race} onChange={(e) => setRace({ ...race, is_stage_race: e.target.checked })} /> A tappe</label>
          <button onClick={saveRace}>Salva dati corsa</button>
        </div>
      </div>

      {race.is_stage_race && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Tappe</h3>
          <div className="row">
            <label>Numero di tappe<input type="number" value={nStages} onChange={(e) => setNStages(e.target.value)} style={{ width: 90 }} /></label>
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={prologue} onChange={(e) => setPrologue(e.target.checked)} /> con prologo</label>
            <button className="secondary" onClick={generate}>Crea le tappe</button>
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Vincitori{race.is_stage_race && ' e maglia di leader'}</h3>
        {!stages.length && <p className="muted">Nessuna tappa. {race.is_stage_race ? 'Creale qui sopra.' : ''}</p>}
        {stages.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Tappa</th><th>Tipo</th><th>Vincitore</th>{race.is_stage_race && <th>Leader dopo la tappa</th>}<th></th></tr></thead>
              <tbody>
                {stages.map((s) => (
                  <tr key={s.id}>
                    <td>{race.is_stage_race ? (s.number === 0 ? 'Prologo' : s.number) : 'Corsa'}</td>
                    <td>
                      <select value={s.kind} onChange={(e) => setStage(s.id, { kind: e.target.value })}>
                        <option value="road">In linea</option><option value="itt">Crono individuale</option><option value="ttt">Cronosquadre</option>
                      </select>
                    </td>
                    <td style={{ minWidth: 200 }}><RiderInput value={s.winner_id} byId={byId} onChange={(t) => setStage(s.id, { winner_id: idOf(t) })} /></td>
                    {race.is_stage_race && <td style={{ minWidth: 200 }}><RiderInput value={leaders[s.id]} byId={byId} onChange={(t) => setLeaders({ ...leaders, [s.id]: idOf(t) })} /></td>}
                    <td>{race.is_stage_race && <button className="secondary" onClick={() => delStage(s)}>✕</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {race.is_stage_race && (
          <>
            <h3>Maglie finali</h3>
            <div className="form">
              <label>Classifica generale<RiderInput value={result.gc_winner_id} byId={byId} onChange={(t) => setResult({ ...result, gc_winner_id: idOf(t) })} /></label>
              {(race.category === '1' || race.category === '2') && (
                <>
                  <label>2° in classifica generale<RiderInput value={result.gc_second_id} byId={byId} onChange={(t) => setResult({ ...result, gc_second_id: idOf(t) })} /></label>
                  <label>3° in classifica generale<RiderInput value={result.gc_third_id} byId={byId} onChange={(t) => setResult({ ...result, gc_third_id: idOf(t) })} /></label>
                </>
              )}
              <label>Classifica scalatori<RiderInput value={result.kom_winner_id} byId={byId} onChange={(t) => setResult({ ...result, kom_winner_id: idOf(t) })} /></label>
              <label>Classifica a punti<RiderInput value={result.points_winner_id} byId={byId} onChange={(t) => setResult({ ...result, points_winner_id: idOf(t) })} /></label>
            </div>
          </>
        )}
        <p className="small muted">Scrivi il nome e sceglilo dall'elenco. Se un nome non compare, il corridore non è nell'archivio: aggiungilo con il Listone.</p>
        <button className="gold" onClick={saveAll} disabled={!stages.length}>Salva risultati</button>
      </div>
      <datalist id="admin-riders">{riders.map((r) => <option key={r.id} value={r.name}>{r.pro_team || ''}</option>)}</datalist>
    </>
  );
}

export default function Page() {
  return <Shell>{(ctx) => <AdminRace {...ctx} />}</Shell>;
}

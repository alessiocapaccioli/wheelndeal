'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { supabase, q } from '@/lib/supabase';
import { readTable, findCol, norm, toNumber, toDateString, fetchAll } from '@/lib/excel';
import { normalizeNationality } from '@/lib/nationality';
import { CATEGORY_LABEL } from '@/lib/rules';

const FIELDS = [
  ['name', 'Nome corridore', ['corridore', 'nome', 'name', 'rider', 'ciclista']],
  ['pro_team', 'Squadra reale', ['squadra', 'team']],
  ['nationality', 'Nazionalità', ['nazionalita', 'nazione', 'nation', 'nat', 'paese', 'country']],
  ['birth_date', 'Data di nascita', ['data di nascita', 'nascita', 'birth', 'data']],
  ['fc_price', 'Quotazione', ['quotazione', 'prezzo', 'valore', 'price', 'costo', 'crediti']],
];

function RidersImport() {
  const [table, setTable] = useState(null);
  const [map, setMap] = useState({});
  const [count, setCount] = useState(null);
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadCount = () => supabase.from('riders').select('*', { count: 'exact', head: true }).then(({ count }) => setCount(count));
  useEffect(() => { loadCount(); }, []);

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null); setMsg(null);
    try {
      const t = await readTable(file);
      const m = {};
      for (const [k, , cands] of FIELDS) m[k] = findCol(t.headers, cands);
      setTable(t); setMap(m);
    } catch (e2) { setErr(e2.message); }
    e.target.value = '';
  }

  async function doImport() {
    if (map.name < 0) return setErr('Scegli la colonna con il nome del corridore.');
    setBusy(true); setErr(null);
    try {
      const existing = await fetchAll('riders', 'id,name');
      const byName = new Map(existing.map((r) => [norm(r.name), r.id]));
      const get = (row, k) => (map[k] >= 0 ? row[map[k]] : null);
      const inserts = [], updates = [];
      const seen = new Set();
      for (const row of table.rows) {
        const name = String(get(row, 'name') ?? '').trim();
        if (!name || seen.has(norm(name))) continue;
        seen.add(norm(name));
        const rec = {
          name,
          pro_team: get(row, 'pro_team') != null ? String(get(row, 'pro_team')).trim() : null,
          nationality: normalizeNationality(get(row, 'nationality')),
          birth_date: toDateString(get(row, 'birth_date')),
          fc_price: toNumber(get(row, 'fc_price')),
        };
        const id = byName.get(norm(name));
        if (id) updates.push({ id, rec }); else inserts.push(rec);
      }
      for (let i = 0; i < inserts.length; i += 500) await q(supabase.from('riders').insert(inserts.slice(i, i + 500)));
      for (let i = 0; i < updates.length; i += 20) {
        await Promise.all(updates.slice(i, i + 20).map((u) => q(supabase.from('riders').update(u.rec).eq('id', u.id))));
      }
      setMsg(`Fatto: ${inserts.length} corridori nuovi, ${updates.length} aggiornati.`);
      setTable(null); loadCount();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Elenco corridori {count != null && <span className="badge">{count} in archivio</span>}</h3>
      <p className="small muted">Carica il Listone di Fantacycling (.xlsx) o un file CSV. I corridori già presenti con lo stesso nome vengono aggiornati, quelli nuovi aggiunti.</p>
      <input type="file" accept=".xlsx,.csv" onChange={onFile} />
      {err && <div className="alert err">{err}</div>}
      {msg && <div className="alert ok">{msg}</div>}
      {table && (
        <>
          <p className="small">Trovate <b>{table.rows.length}</b> righe. Controlla a quale colonna corrisponde ogni dato:</p>
          <div className="form">
            {FIELDS.map(([k, label]) => (
              <label key={k}>{label}
                <select value={map[k]} onChange={(e) => setMap({ ...map, [k]: Number(e.target.value) })}>
                  <option value={-1}>— non presente —</option>
                  {table.headers.map((h, i) => <option key={i} value={i}>{h || `Colonna ${i + 1}`}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="table-wrap" style={{ marginTop: 10 }}>
            <table>
              <thead><tr>{FIELDS.map(([k, label]) => <th key={k}>{label}</th>)}</tr></thead>
              <tbody>
                {table.rows.slice(0, 5).map((r, i) => (
                  <tr key={i}>{FIELDS.map(([k]) => <td key={k}>{map[k] >= 0 ? String(r[map[k]] ?? '') : '—'}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="gold" disabled={busy} onClick={doImport}>{busy ? 'Importo…' : 'Importa'}</button>
            <button className="secondary" onClick={() => setTable(null)}>Annulla</button>
          </div>
        </>
      )}
    </div>
  );
}

function Calendar() {
  const [season, setSeason] = useState(new Date().getFullYear());
  const [races, setRaces] = useState(null);
  const [err, setErr] = useState(null);
  const [form, setForm] = useState({ name: '', category: '3', country: 'IT', start_date: '', is_stage_race: false });

  const load = () => q(supabase.from('races').select('*').eq('season', season).order('start_date')).then(setRaces).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [season]);

  async function add(e) {
    e.preventDefault(); setErr(null);
    try {
      const r = await q(supabase.from('races').insert({ ...form, season: Number(season), country: form.country.toUpperCase() }).select().single());
      if (!r.is_stage_race) await q(supabase.from('stages').insert({ race_id: r.id, number: 1, stage_date: r.start_date, kind: /crono/i.test(r.name) ? 'itt' : 'road' }));
      setForm({ ...form, name: '' }); load();
    } catch (e2) { setErr(e2.message); }
  }
  async function copyNext() {
    const target = Number(season) + 1;
    if (!window.confirm(`Copiare le ${races.length} corse del ${season} nella stagione ${target}? Le date verranno spostate di un anno: poi correggile dove serve.`)) return;
    try {
      const rows = races.map((r) => {
        const d = new Date(r.start_date); d.setFullYear(d.getFullYear() + 1);
        return { season: target, name: r.name, category: r.category, country: r.country, is_stage_race: r.is_stage_race, start_date: d.toISOString().slice(0, 10) };
      });
      const created = await q(supabase.from('races').upsert(rows, { onConflict: 'season,name', ignoreDuplicates: true }).select());
      const oneDay = created.filter((r) => !r.is_stage_race);
      if (oneDay.length) await q(supabase.from('stages').upsert(oneDay.map((r) => ({ race_id: r.id, number: 1, stage_date: r.start_date, kind: /crono/i.test(r.name) ? 'itt' : 'road' })), { onConflict: 'race_id,number', ignoreDuplicates: true }));
      setSeason(target);
    } catch (e) { setErr(e.message); }
  }

  return (
    <div className="card">
      <div className="row">
        <h3 style={{ margin: 0 }}>Calendario</h3>
        <input type="number" value={season} onChange={(e) => setSeason(e.target.value)} style={{ width: 100 }} />
        <span className="spacer" />
        {races?.length > 0 && <button className="secondary" onClick={copyNext}>Copia nel {Number(season) + 1}</button>}
      </div>
      {err && <div className="alert err">{err}</div>}
      <div className="table-wrap" style={{ marginTop: 10 }}>
        <table>
          <thead><tr><th>Data</th><th>Corsa</th><th>Cat.</th><th>Paese</th><th>Tipo</th></tr></thead>
          <tbody>
            {races?.map((r) => (
              <tr key={r.id}>
                <td>{r.start_date}</td><td><Link href={`/admin/corsa/${r.id}`}>{r.name}</Link></td><td>{CATEGORY_LABEL[r.category]}</td><td>{r.country}</td><td>{r.is_stage_race ? 'a tappe' : 'un giorno'}</td>
              </tr>
            ))}
            {races?.length === 0 && <tr><td colSpan={5} className="muted">Nessuna corsa in questa stagione.</td></tr>}
          </tbody>
        </table>
      </div>
      <form onSubmit={add} style={{ marginTop: 12 }}>
        <div className="form">
          <label>Nome<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <label>Categoria Fantacycling
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Paese (2 lettere)<input maxLength={2} value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} required /></label>
          <label>Data di partenza<input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} required /></label>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" checked={form.is_stage_race} onChange={(e) => setForm({ ...form, is_stage_race: e.target.checked })} /> Corsa a tappe</label>
          <button className="gold">Aggiungi corsa</button>
        </div>
      </form>
    </div>
  );
}

function Admin({ profile }) {
  if (!profile) return <div className="muted">Caricamento…</div>;
  if (!profile.is_admin) return <div className="alert err">Questa pagina è riservata all'amministratore del sito.</div>;
  return (
    <>
      <h1>Corridori e corse</h1>
      <p className="muted">Dati comuni a tutte le leghe: elenco dei corridori, calendario, vincitori e maglie. Li gestisce solo l'amministratore del sito.</p>
      <RidersImport />
      <Calendar />
    </>
  );
}

export default function Page() {
  return <Shell>{(ctx) => <Admin {...ctx} />}</Shell>;
}

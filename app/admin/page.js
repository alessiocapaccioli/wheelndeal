'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { supabase, q } from '@/lib/supabase';
import { readTable, findCol, norm, toNumber, toDateString, fetchAll, yes, downloadCsv } from '@/lib/excel';
import { normalizeNationality } from '@/lib/nationality';
import { CATEGORY_LABEL } from '@/lib/rules';
import { ridersCsv } from '@/lib/ridersCsv';

const FIELDS = [
  ['name', 'Nome corridore', ['corridore', 'nome', 'name', 'rider', 'ciclista']],
  ['pro_team', 'Squadra reale', ['squadra', 'team']],
  ['nationality', 'Nazionalità', ['nazionalita', 'nazione', 'nation', 'nat', 'paese', 'country']],
  ['birth_date', 'Data di nascita', ['data di nascita', 'nascita', 'birth', 'data']],
  ['fc_price', 'Quotazione', ['quotazione', 'prezzo', 'valore', 'price', 'costo', 'crediti']],
  ['age', 'Età (se manca la data di nascita)', ['eta', 'età', 'age']],
  ['neopro', 'Neopro (SI/NO)', ['neopro', 'neo pro', 'neo-pro']],
  ['first_pro_season', 'Prima stagione da pro', ['prima stagione da pro', 'prima stagione', 'first pro season']],
];
// i neopro del listone sono quelli della stagione che sta per iniziare (da agosto in poi si guarda all'anno dopo)
const NEOPRO_SEASON = new Date().getMonth() >= 7 ? new Date().getFullYear() + 1 : new Date().getFullYear();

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
      const existing = await fetchAll('riders', 'id,name,first_pro_season,birth_date');
      const byName = new Map(existing.map((r) => [norm(r.name), r.id]));
      const firstPro = new Map(existing.map((r) => [r.id, r.first_pro_season]));
      const hasBirth = new Set(existing.filter((r) => r.birth_date).map((r) => r.id));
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
          // senza data di nascita si stima dall'età (1° luglio): basta per il controllo under 25
          birth_date: toDateString(get(row, 'birth_date')) || (toNumber(get(row, 'age')) ? `${new Date().getFullYear() - toNumber(get(row, 'age'))}-07-01` : null),
          fc_price: toNumber(get(row, 'fc_price')),
        };
        const id = byName.get(norm(name));
        // prima stagione da pro: colonna esplicita, oppure Neopro = SI (stagione in arrivo); NO toglie un neopro segnato per errore
        const fps = map.first_pro_season >= 0 ? toNumber(get(row, 'first_pro_season')) : null;
        if (fps) rec.first_pro_season = fps;
        else if (map.neopro >= 0) {
          if (yes(get(row, 'neopro'))) rec.first_pro_season = NEOPRO_SEASON;
          else if (id && firstPro.get(id) === NEOPRO_SEASON) rec.first_pro_season = null;
        }
        if (id) {
          // aggiornamento: le celle vuote non cancellano i dati che ci sono già, e l'età non sostituisce una data di nascita vera
          if (!toDateString(get(row, 'birth_date')) && hasBirth.has(id)) delete rec.birth_date;
          for (const k of ['pro_team', 'nationality', 'birth_date', 'fc_price']) if (rec[k] == null || rec[k] === '') delete rec[k];
          updates.push({ id, rec });
        } else inserts.push(rec);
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
      <div className="row">
        <input type="file" accept=".xlsx,.csv" onChange={onFile} />
        <button type="button" className="secondary" disabled={!count} onClick={async () => {
          try { downloadCsv('elenco_corridori.csv', ridersCsv(await fetchAll('riders', 'id,name,nationality,birth_date,pro_team,fc_price,first_pro_season'))); } catch (e) { setErr(e.message); }
        }}>Scarica l'elenco corridori</button>
      </div>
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


// Categoria scritta in vari modi: "2.5", "2,5", "Cat. 2.5", 2.5 → '2.5'
function parseCategory(v) {
  if (v == null) return null;
  const m = String(v).replace(',', '.').match(/(\d+(\.5)?)/);
  if (!m) return null;
  const c = String(Number(m[1]));
  return ['1', '2', '2.5', '3', '4', '5'].includes(c) ? c : null;
}

const RACES_TEMPLATE_HEADER = ['Stagione', 'Data', 'Corsa', 'Categoria', 'Paese', 'Tipo', 'Numero tappe', 'Prologo'];

function RacesImport({ onDone }) {
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null); setMsg(null);
    try {
      const { headers, rows } = await readTable(file);
      const c = {
        season: findCol(headers, ['stagione', 'anno', 'season']),
        date: findCol(headers, ['data', 'data partenza', 'date']),
        name: findCol(headers, ['corsa', 'nome', 'gara', 'race']),
        cat: findCol(headers, ['categoria', 'cat', 'category']),
        country: findCol(headers, ['paese', 'nazione', 'country']),
        type: findCol(headers, ['tipo', 'type']),
        n: findCol(headers, ['numero tappe', 'tappe', 'stages']),
        pro: findCol(headers, ['prologo', 'prologue']),
      };
      if (c.name < 0 || c.date < 0 || c.cat < 0) throw new Error('Nel file servono almeno le colonne Corsa, Data e Categoria.');
      const list = rows.map((r, i) => {
        const name = String(r[c.name] ?? '').trim();
        const date = toDateString(r[c.date]);
        const season = toNumber(c.season >= 0 ? r[c.season] : null) || (date ? Number(date.slice(0, 4)) : null);
        const category = parseCategory(r[c.cat]);
        const country = String(c.country >= 0 ? r[c.country] ?? '' : '').trim().toUpperCase().slice(0, 2);
        const tipo = norm(c.type >= 0 ? r[c.type] : '');
        const nStages = toNumber(c.n >= 0 ? r[c.n] : null);
        const isStage = tipo.includes('tapp') || tipo.includes('stage') || (nStages != null && nStages > 1);
        const problems = [];
        if (!name) problems.push('nome mancante');
        if (!date) problems.push('data non valida (usa gg/mm/aaaa)');
        if (!category) problems.push('categoria non valida (1, 2, 2.5, 3, 4, 5)');
        if (country.length !== 2) problems.push('paese: servono 2 lettere (IT, FR…)');
        return { line: i + 2, name, date, season, category, country, isStage, nStages: isStage ? nStages || 0 : 1, prologue: c.pro >= 0 && yes(r[c.pro]), problems };
      });
      setPreview(list);
    } catch (e2) { setErr(e2.message); }
    e.target.value = '';
  }

  async function doImport() {
    const ok = preview.filter((p) => !p.problems.length);
    setBusy(true); setErr(null);
    try {
      const races = await q(supabase.from('races').upsert(ok.map((p) => ({
        season: p.season, name: p.name, category: p.category, country: p.country, start_date: p.date, is_stage_race: p.isStage,
      })), { onConflict: 'season,name' }).select());
      const byKey = new Map(races.map((r) => [`${r.season}|${r.name}`, r]));
      const stages = [];
      for (const p of ok) {
        const r = byKey.get(`${p.season}|${p.name}`);
        if (!r) continue;
        if (!p.isStage) {
          stages.push({ race_id: r.id, number: 1, stage_date: p.date, kind: /crono|time trial|itt/i.test(p.name) ? 'itt' : 'road' });
        } else {
          const start = new Date(`${p.date}T12:00:00Z`);
          let day = 0;
          if (p.prologue) stages.push({ race_id: r.id, number: 0, stage_date: p.date, kind: 'itt' }), day++;
          for (let i = 1; i <= p.nStages; i++, day++) {
            stages.push({ race_id: r.id, number: i, stage_date: new Date(start.getTime() + day * 86400000).toISOString().slice(0, 10), kind: 'road' });
          }
        }
      }
      // le tappe già presenti (con vincitori) non vengono toccate
      for (let i = 0; i < stages.length; i += 500) {
        await q(supabase.from('stages').upsert(stages.slice(i, i + 500), { onConflict: 'race_id,number', ignoreDuplicates: true }));
      }
      setMsg(`Fatto: ${races.length} corse importate o aggiornate, tappe create dove mancavano.`);
      setPreview(null);
      onDone?.(ok[0]?.season);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Importa il calendario da file</h3>
      <p className="small muted">
        Colonne: <b>Stagione</b>, <b>Data</b> (gg/mm/aaaa), <b>Corsa</b>, <b>Categoria</b> (1, 2, 2.5, 3, 4, 5), <b>Paese</b> (2 lettere: IT, FR, BE, ES, CH…),
        <b> Tipo</b> (tappe / giorno), <b>Numero tappe</b>, <b>Prologo</b> (SI/NO). Le corse già presenti con lo stesso nome nella stessa stagione vengono aggiornate;
        le tappe esistenti e i loro vincitori non vengono toccati.
      </p>
      <div className="row">
        <input type="file" accept=".xlsx,.csv" onChange={onFile} />
        <button type="button" className="secondary" onClick={() => downloadCsv('modello_calendario.csv', [
          RACES_TEMPLATE_HEADER,
          ['2027', '09/05/2027', "Giro d'Italia", 'Cat. 2', 'IT', 'tappe', 21, 'NO'],
          ['2027', '21/03/2027', 'Milano-Sanremo', 'Cat. 2.5', 'IT', 'giorno', '', ''],
        ])}>Scarica il modello</button>
      </div>
      {err && <div className="alert err">{err}</div>}
      {msg && <div className="alert ok">{msg}</div>}
      {preview && (
        <>
          <p><b>{preview.filter((p) => !p.problems.length).length}</b> corse pronte, <b>{preview.filter((p) => p.problems.length).length}</b> con problemi.</p>
          <div className="table-wrap" style={{ maxHeight: 380 }}>
            <table>
              <thead><tr><th>Riga</th><th>Data</th><th>Corsa</th><th>Cat.</th><th>Paese</th><th>Tipo</th><th>Note</th></tr></thead>
              <tbody>
                {preview.map((p) => (
                  <tr key={p.line}>
                    <td>{p.line}</td><td>{p.date}</td><td>{p.name}</td><td>{p.category}</td><td>{p.country}</td>
                    <td>{p.isStage ? `${p.nStages} tappe${p.prologue ? ' + prologo' : ''}` : 'un giorno'}</td>
                    <td>{p.problems.length ? <span className="neg small">{p.problems.join('; ')}</span> : <span className="badge green">OK</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="gold" disabled={busy || !preview.some((p) => !p.problems.length)} onClick={doImport}>{busy ? 'Importo…' : 'Importa le corse pronte'}</button>
            <button className="secondary" onClick={() => setPreview(null)}>Annulla</button>
          </div>
        </>
      )}
    </div>
  );
}

function Calendar({ reloadKey, initialSeason }) {
  const [season, setSeason] = useState(initialSeason || new Date().getFullYear() + 1);
  const [races, setRaces] = useState(null);
  // all'apertura mostra l'ultima stagione che ha corse nel calendario
  useEffect(() => {
    if (initialSeason) return;
    supabase.from('races').select('season').order('season', { ascending: false }).limit(1).then(({ data }) => { if (data?.[0]) setSeason(data[0].season); });
  }, []);
  useEffect(() => { if (initialSeason) setSeason(initialSeason); }, [initialSeason, reloadKey]);
  const [err, setErr] = useState(null);
  const [form, setForm] = useState({ name: '', category: '3', country: 'IT', start_date: '', is_stage_race: false });

  const load = () => q(supabase.from('races').select('*').eq('season', season).order('start_date')).then(setRaces).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [season, reloadKey]);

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
  const [reloadKey, setReloadKey] = useState(0);
  const [importedSeason, setImportedSeason] = useState(null);
  if (!profile) return <div className="muted">Caricamento…</div>;
  if (!profile.is_admin) return <div className="alert err">Questa pagina è riservata all'amministratore del sito.</div>;
  return (
    <>
      <h1>Corridori e corse</h1>
      <p className="muted">Dati comuni a tutte le leghe: elenco dei corridori, calendario, vincitori e maglie. Li gestisce solo l'amministratore del sito.</p>
      <RidersImport />
      <RacesImport onDone={(season) => { setImportedSeason(season); setReloadKey((k) => k + 1); }} />
      <Calendar reloadKey={reloadKey} initialSeason={importedSeason} />
    </>
  );
}

export default function Page() {
  return <Shell>{(ctx) => <Admin {...ctx} />}</Shell>;
}

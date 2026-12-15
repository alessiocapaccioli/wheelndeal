'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { supabase, q } from '@/lib/supabase';
import { DEFAULT_SETTINGS } from '@/lib/rules';

function Home({ session }) {
  const [leagues, setLeagues] = useState(null);
  const [name, setName] = useState('');
  const [season, setSeason] = useState(new Date().getFullYear() + 1);
  const [code, setCode] = useState('');
  const [err, setErr] = useState(null);

  async function load() {
    const rows = await q(supabase.from('league_members').select('role, leagues(id, name, season)').eq('user_id', session.user.id));
    setLeagues(rows.filter((r) => r.leagues));
  }
  useEffect(() => { load().catch((e) => setErr(e.message)); }, []);

  async function create(e) {
    e.preventDefault(); setErr(null);
    try {
      await q(supabase.from('leagues').insert({ name, season: Number(season), owner_id: session.user.id, settings: DEFAULT_SETTINGS }).select().single());
      setName(''); await load();
    } catch (e) { setErr(e.message); }
  }
  async function join(e) {
    e.preventDefault(); setErr(null);
    try {
      await q(supabase.rpc('join_league', { code: code.trim() }));
      setCode(''); await load();
    } catch (e) { setErr(e.message); }
  }

  return (
    <>
      <div className="hero">
        <h1>Le mie <span className="hl">leghe</span></h1>
        <div>Crea una lega e diventane il commissario, oppure entra con il codice invito che ti ha dato un amico.</div>
      </div>
      {err && <div className="alert err">{err}</div>}
      <div className="grid">
        {leagues === null && <div className="muted">Caricamento…</div>}
        {leagues?.length === 0 && <div className="card muted">Non fai ancora parte di nessuna lega.</div>}
        {leagues?.map((r) => (
          <Link key={r.leagues.id} href={`/lega/${r.leagues.id}`} className="card teamcard" style={{ color: 'inherit' }}>
            <div className="kpi">{r.leagues.name}</div>
            <div className="muted">Stagione {r.leagues.season}</div>
            <span className={`badge ${r.role === 'commissioner' ? 'gold' : ''}`}>{r.role === 'commissioner' ? 'Commissario' : 'Manager'}</span>
          </Link>
        ))}
      </div>
      <div className="grid" style={{ marginTop: 10 }}>
        <form className="card" onSubmit={create} style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ margin: 0 }}>Crea una lega</h3>
          <label>Nome della lega<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
          <label>Stagione<input type="number" value={season} onChange={(e) => setSeason(e.target.value)} required /></label>
          <button className="gold">Crea</button>
        </form>
        <form className="card" onSubmit={join} style={{ display: 'grid', gap: 10 }}>
          <h3 style={{ margin: 0 }}>Entra in una lega</h3>
          <label>Codice invito<input value={code} onChange={(e) => setCode(e.target.value)} required /></label>
          <button>Entra</button>
        </form>
      </div>
    </>
  );
}

export default function Page() {
  return <Shell>{(ctx) => <Home {...ctx} />}</Shell>;
}

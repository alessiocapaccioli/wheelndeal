'use client';
import Link from 'next/link';
import { useState } from 'react';
import { supabase, q } from '@/lib/supabase';
import { COUNTRIES, SPONSOR_BRANDS, TECH_BRANDS } from '@/lib/rules';
import { fmt, teamCash } from '@/lib/useLeague';
import Flag from '@/components/Flag';
import BikeArt from '@/components/BikeArt';
import JerseyArt from '@/components/JerseyArt';
import SponsorLogo from '@/components/SponsorLogo';
import BudgetInfo from './BudgetInfo';
import { teamBudget } from '@/lib/calc';

const EMPTY = { name: '', manager_id: '', country: 'IT', sponsor_offer: 'prudente', sponsor_brand: '', tech_specialty: 'salita', tech_brand: '', primary: '#1E3A8A', secondary: '#FFFFFF' };

export function TeamForm({ league, teams, members, initial, onDone, isCommissioner, userId }) {
  const core = isCommissioner || league.team_edit_open; // affiliazione e sponsor
  const [f, setF] = useState(initial ? {
    ...EMPTY, ...initial, manager_id: initial.manager_id || '',
    primary: initial.colors?.primary || EMPTY.primary, secondary: initial.colors?.secondary || EMPTY.secondary,
  } : EMPTY);
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const others = teams.filter((t) => t.id !== initial?.id);
  const takenSponsor = new Set(others.map((t) => t.sponsor_brand));
  const takenTech = new Set(others.map((t) => t.tech_brand));

  async function save(e) {
    e.preventDefault(); setErr(null);
    const row = {
      league_id: league.id, name: f.name.trim(), manager_id: isCommissioner ? f.manager_id || null : initial?.manager_id ?? userId, country: f.country,
      sponsor_offer: f.sponsor_offer, sponsor_brand: f.sponsor_brand || null,
      tech_specialty: f.tech_specialty, tech_brand: f.tech_brand || null,
      colors: { primary: f.primary, secondary: f.secondary },
    };
    try {
      if (initial) await q(supabase.from('teams').update(row).eq('id', initial.id));
      else await q(supabase.from('teams').insert(row));
      onDone();
    } catch (e) { setErr(e.message.includes('duplicate') ? 'Nome squadra o sponsor già usato da un\'altra squadra.' : e.message); }
  }

  return (
    <form className="card" onSubmit={save}>
      <h3 style={{ marginTop: 0 }}>{initial ? `Modifica ${initial.name}` : 'Nuova squadra'}</h3>
      <div className="form">
        <label>Nome squadra (deve contenere lo sponsor)<input value={f.name} onChange={set('name')} required /></label>
        {isCommissioner && <label>Manager
          <select value={f.manager_id} onChange={set('manager_id')}>
            <option value="">— nessuno —</option>
            {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.profiles?.display_name}</option>)}
          </select>
        </label>}
        <label>Nazione di affiliazione
          <select disabled={!core} value={f.country} onChange={set('country')}>
            {Object.entries(COUNTRIES).map(([k, c]) => <option key={k} value={k}>{c.flag} {c.nome}</option>)}
          </select>
        </label>
        <label>Offerta sponsor principale
          <select disabled={!core} value={f.sponsor_offer} onChange={(e) => setF({ ...f, sponsor_offer: e.target.value, sponsor_brand: '' })}>
            <option value="prudente">Prudente</option><option value="equilibrata">Equilibrata</option><option value="ambiziosa">Ambiziosa</option>
          </select>
        </label>
        <label>Sponsor principale
          <select disabled={!core} value={f.sponsor_brand} onChange={set('sponsor_brand')}>
            <option value="">— scegli —</option>
            {SPONSOR_BRANDS[f.sponsor_offer].map((b) => <option key={b} value={b} disabled={takenSponsor.has(b)}>{b}{takenSponsor.has(b) ? ' (preso)' : ''}</option>)}
          </select>
        </label>
        <label>Specialità sponsor tecnico
          <select disabled={!core} value={f.tech_specialty} onChange={(e) => setF({ ...f, tech_specialty: e.target.value, tech_brand: '' })}>
            <option value="salita">Salita</option><option value="volata">Volata</option><option value="crono">Crono</option><option value="classiche">Classiche</option>
          </select>
        </label>
        <label>Sponsor tecnico
          <select disabled={!core} value={f.tech_brand} onChange={set('tech_brand')}>
            <option value="">— scegli —</option>
            {TECH_BRANDS[f.tech_specialty].map((b) => <option key={b} value={b}>{b}{takenTech.has(b) ? ' (anche per un\'altra squadra)' : ''}</option>)}
          </select>
        </label>
        <label>Colore principale<input type="color" value={f.primary} onChange={set('primary')} /></label>
        <label>Colore secondario<input type="color" value={f.secondary} onChange={set('secondary')} /></label>
      </div>
      <div className="row" style={{ marginTop: 10, alignItems: 'flex-end' }}>
        <div><div className="small muted">Anteprima della maglia</div><JerseyArt primary={f.primary} secondary={f.secondary} sponsor={f.sponsor_brand} label={f.sponsor_label} tech={f.tech_brand} country={f.country} width={180} /></div>
        <div><div className="small muted">Anteprima della bici</div><BikeArt specialty={f.tech_specialty} primary={f.primary} secondary={f.secondary} brand={f.tech_brand} width={300} /></div>
      </div>
      {!core && <div className="alert warn">Affiliazione e sponsor si possono cambiare solo quando il commissario apre la finestra squadre. Nome e colori puoi cambiarli sempre.</div>}
      {err && <div className="alert err">{err}</div>}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="gold">Salva</button>
        <button type="button" className="secondary" onClick={onDone}>Annulla</button>
      </div>
    </form>
  );
}

export default function Teams(props) {
  const { league, teams, members, ledger, contracts, isCommissioner, reload, userId, myTeam, settings } = props;
  const win = league.market_open ? league.market_window || 'inizio' : 'inizio';
  const [editing, setEditing] = useState(null);
  const canCreate = isCommissioner || (league.team_edit_open && !myTeam);
  return (
    <>
      {!editing && canCreate && <button className="gold" onClick={() => setEditing('new')}>{isCommissioner ? '+ Nuova squadra' : '+ Crea la mia squadra'}</button>}
      {!editing && !isCommissioner && !myTeam && !league.team_edit_open && <div className="alert warn">Non hai ancora una squadra. Potrai crearla quando il commissario apre la finestra squadre.</div>}
      {editing && <TeamForm league={league} teams={teams} members={members} isCommissioner={isCommissioner} userId={userId} initial={editing === 'new' ? null : editing} onDone={() => { setEditing(null); reload(); }} />}
      <div className="grid" style={{ marginTop: 14 }}>
        {teams.map((t) => {
          const mgr = members.find((m) => m.user_id === t.manager_id)?.profiles?.display_name;
          const n = contracts.filter((c) => c.team_id === t.id && c.status === 'active' && !c.is_stagiaire).length;
          return (
            <div key={t.id} className="card teamcard" style={{ borderLeftColor: t.colors?.primary || '#0b1e5b' }}>
              <div className="row">
                <Flag code={t.country} size={18} />
                <Link href={`/lega/${league.id}/squadra/${t.id}`} className="kpi" style={{ fontSize: 18 }}>{t.name}</Link>
              </div>
              <div className="row" style={{ margin: '4px 0', flexWrap: 'nowrap', gap: 4 }}>
                <JerseyArt primary={t.colors?.primary || '#1343a7'} secondary={t.colors?.secondary || '#ffffff'} sponsor={t.sponsor_brand || ''} label={t.sponsor_label || ''} tech={t.tech_brand || ''} country={t.country} width={95} />
                {t.tech_specialty && <BikeArt specialty={t.tech_specialty} primary={t.colors?.primary || '#1343a7'} secondary={t.colors?.secondary || '#ffffff'} brand={t.tech_brand || ''} width={150} />}
              </div>
              <div className="muted small">Manager: {mgr || '—'}</div>
              <div className="small row" style={{ gap: 6 }}>{t.sponsor_brand ? <SponsorLogo brand={t.sponsor_brand} label={t.sponsor_label} size={26} /> : <b>—</b>} <span className="muted">({t.sponsor_offer})</span></div>
              <div className="small">Tecnico: <b>{t.tech_brand || '—'}</b> · {t.tech_specialty}</div>
              <div className="row small" style={{ marginTop: 6 }}>
                <span className="badge">{n} corridori</span>
                <span className="badge gold">Cassa {fmt(teamCash(ledger, t.id))} cr</span>
                <span className="spacer" />
                {(isCommissioner || t.manager_id === userId) && <button className="secondary" onClick={() => setEditing(t)}>Modifica</button>}
              </div>
              <BudgetInfo compact b={teamBudget({ ledger, team: t, season: league.season, settings, window: win })} />
            </div>
          );
        })}
      </div>
    </>
  );
}

'use client';
import Link from 'next/link';
import { useState } from 'react';
import { supabase, q } from '@/lib/supabase';
import { useParams } from 'next/navigation';
import Shell from '@/components/Shell';
import { useLeague, fmt, teamCash, teamPoints } from '@/lib/useLeague';
import { COUNTRIES, WINDOWS } from '@/lib/rules';
import { teamForecast, adjustment, teamBudget } from '@/lib/calc';
import BudgetInfo from '@/components/league/BudgetInfo';
import { ForecastCard } from '@/components/league/Finance';
import Flag from '@/components/Flag';
import BikeArt from '@/components/BikeArt';
import JerseyArt from '@/components/JerseyArt';
import SponsorLogo from '@/components/SponsorLogo';

const KIND = {
  cassa_iniziale: 'Cassa iniziale', stipendi: 'Stipendi', gestione: 'Costi di gestione', taglio: 'Taglio', stagista: 'Stagista',
  premio_corsa: 'Premio corsa', premio_risultato: 'Premio risultato', bonus_nazionale: 'Sponsor nazionale · vittoria', bonus_speciale_nazionale: 'Sponsor nazionale · premio speciale',
  bonus_tecnico: 'Sponsor tecnico · bonus', bonus_maglia: 'Giorni in maglia', sponsor_principale: 'Sponsor principale',
  sponsor_tecnico: 'Sponsor tecnico', sponsor_nazionale: 'Sponsor nazionale', indennizzo: 'Indennizzo rescissione', rettifica: 'Rettifica',
};

// Nome dello sponsor principale: il manager (o il commissario) lo può personalizzare quando vuole.
function SponsorName({ t, reload }) {
  const [v, setV] = useState(t.sponsor_label || '');
  const [msg, setMsg] = useState(null);
  async function save(e) {
    e.preventDefault(); setMsg(null);
    try {
      await q(supabase.from('teams').update({ sponsor_label: v.trim() || null }).eq('id', t.id));
      setMsg('Salvato.'); reload();
    } catch (e2) { setMsg(e2.message); }
  }
  return (
    <form onSubmit={save} className="row" style={{ justifyContent: 'center', marginTop: 10, gap: 6 }}>
      <input value={v} maxLength={40} onChange={(e) => setV(e.target.value)} placeholder={t.sponsor_brand || 'Nome dello sponsor'} style={{ maxWidth: 230 }} />
      <button className="secondary">Cambia nome sponsor</button>
      {msg && <span className="small muted">{msg}</span>}
      <div className="small muted" style={{ width: '100%' }}>Vuoto = nome dell'elenco ({t.sponsor_brand || '—'}). Il tipo di sponsor resta quello scelto.</div>
    </form>
  );
}

function Team({ session }) {
  const { id, teamId } = useParams();
  const { data, error, reload } = useLeague(id, session.user.id);
  if (error) return <div className="alert err">{error}</div>;
  if (!data) return <div className="muted">Caricamento…</div>;
  const { league, teams, contracts, ledger, entries, races, members, settings } = data;
  const t = teams.find((x) => x.id === teamId);
  if (!t) return <div className="alert err">Squadra non trovata.</div>;
  const mgr = members.find((m) => m.user_id === t.manager_id)?.profiles?.display_name;
  const mine = contracts.filter((c) => c.team_id === t.id && c.status === 'active').sort((a, b) => b.salary_current - a.salary_current);
  const raceName = (rid) => races.find((r) => r.id === rid)?.name;
  const moves = ledger.filter((l) => l.team_id === t.id);
  let run = 0;
  const p = t.colors?.primary || '#0b1e5b';
  const s2 = t.colors?.secondary || '#ffffff';
  const pts = new Map();
  for (const e of entries.filter((e) => e.team_id === t.id)) pts.set(e.rider_id, (pts.get(e.rider_id) || 0) + Number(e.points));
  return (
    <>
      <p><Link href={`/lega/${league.id}`}>← {league.name}</Link></p>
      <div className="hero" style={{ background: `linear-gradient(130deg, ${p}, #141414)`, color: '#fff' }}>
        <div className="row">
          <div style={{ width: 54, height: 54, borderRadius: 12, background: `linear-gradient(135deg, ${s2} 50%, ${p} 50%)`, border: '2px solid #fff' }} />
          <div>
            <h1 style={{ margin: 0 }}>{t.name}</h1>
            <div><Flag code={t.country} /> {COUNTRIES[t.country]?.nome} · coeff. ×{settings.nazioni[t.country]?.coeff} · Manager: {mgr || '—'}</div>
          </div>
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <span className="badge gold">Cassa {fmt(teamCash(ledger, t.id))} cr</span>
          <span className="badge">Punti {league.season}: {fmt(teamPoints(entries, t.id))}</span>
          <span className="badge">Sponsor: {t.sponsor_label || t.sponsor_brand || '—'} ({t.sponsor_offer})</span>
          <span className="badge">Tecnico: {t.tech_brand || '—'} · {t.tech_specialty}</span>
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ alignItems: 'flex-start', gap: 24 }}>
          <div style={{ flex: '1 1 240px', textAlign: 'center' }}>
            <h3 style={{ marginTop: 0 }}>La maglia</h3>
            <JerseyArt primary={p} secondary={s2} sponsor={t.sponsor_brand || ''} label={t.sponsor_label || ''} tech={t.tech_brand || ''} country={t.country} width={280} />
            {(t.sponsor_brand || t.sponsor_label) && <div style={{ marginTop: 8 }}><SponsorLogo brand={t.sponsor_brand} label={t.sponsor_label} size={34} /></div>}
            {(data.isCommissioner || t.manager_id === session.user.id) && <SponsorName t={t} reload={reload} />}
          </div>
          <div style={{ flex: '1 1 320px', textAlign: 'center' }}>
            <h3 style={{ marginTop: 0 }}>La bici</h3>
            <BikeArt specialty={t.tech_specialty || 'salita'} primary={p} secondary={s2} brand={t.tech_brand || ''} width={380} />
            <div className="small muted">{t.tech_brand || 'Sponsor tecnico da scegliere'} · specialità {t.tech_specialty || '—'}</div>
          </div>
        </div>
      </div>

      <h2>Situazione economica</h2>
      {(() => {
        const f = teamForecast({ team: t, contracts, settings, season: league.season, cash: teamCash(ledger, t.id) });
        return (
          <>
            <BudgetInfo b={teamBudget({ ledger, team: t, season: league.season, settings, window: league.market_open ? league.market_window || 'inizio' : 'inizio' })} />
            <ForecastCard f={f} season={league.season} />
            <h2>Rosa e costo dei contratti</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Corridore</th><th>Squadra reale</th><th>Contratto</th><th className="num">Stipendio</th><th className="num">Costo {league.season}</th><th className="num">Costo {league.season + 1}</th><th className="num">Punti {league.season}</th></tr></thead>
                <tbody>
                  {f.righe.sort((a, b) => (a.c.status === 'active' ? 0 : 1) - (b.c.status === 'active' ? 0 : 1) || b.ora - a.ora).map(({ c, ora, poi }) => {
                    const punti = pts.get(c.rider_id) || 0;
                    const end = c.start_season + c.years - 1;
                    // passibile di adeguamento: pluriennale che continua, sotto la soglia, non neopro
                    const adeg = c.status === 'active' && !c.is_neopro && !c.is_stagiaire && end > league.season && Number(c.salary_current) < settings.adeguamento.soglia;
                    const plus = adeg ? adjustment(c, punti, settings) : 0;
                    return (
                      <tr key={c.id} style={c.status !== 'active' ? { opacity: 0.6 } : null}>
                        <td>{c.riders?.name} <span className="muted small">{c.riders?.nationality}</span> {c.is_neopro && <span className="badge">neopro</span>} {c.is_stagiaire && <span className="badge">stagista</span>} {c.status === 'cut' && <span className="badge red">tagliato</span>}{c.status === 'expired' && <span className="badge">svincolato</span>}{c.status === 'released' && <span className="badge">rescissione consensuale</span>}</td>
                        <td className="small">{c.riders?.pro_team}</td>
                        <td className="small">{c.start_season}–{end}{c.joined_window !== 'inizio' && ` · ${WINDOWS[c.joined_window]}`}</td>
                        <td className="num">{fmt(c.salary_current)}</td>
                        <td className="num">{fmt(ora)}</td>
                        <td className="num" style={adeg ? { color: 'var(--red)', fontWeight: 700 } : null} title={adeg ? 'Contratto soggetto ad adeguamento a fine stagione' : undefined}>
                          {poi ? fmt(poi) : '—'}
                          {adeg && plus > 0 && <div className="small">stima +{fmt(plus * f.coeff)}</div>}
                        </td>
                        <td className="num">{fmt(punti)}</td>
                      </tr>
                    );
                  })}
                  <tr><td colSpan={4}><b>Totale stipendi (con coefficiente ×{f.coeff})</b></td><td className="num"><b>{fmt(f.stipendiOra)}</b></td><td className="num"><b>{fmt(f.stipendiPoi)}</b></td><td></td></tr>
                </tbody>
              </table>
            </div>
            <p className="small muted"><span style={{ color: 'var(--red)', fontWeight: 700 }}>In rosso</span>: contratti pluriennali sotto i {settings.adeguamento.soglia} cr, soggetti ad adeguamento a fine stagione (punti ÷ stipendio × {settings.adeguamento.divisore}). La stima usa i punti fatti finora.</p>
          </>
        );
      })()}

      <h2>Movimenti di cassa</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Stagione</th><th>Voce</th><th>Dettaglio</th><th className="num">Importo</th><th className="num">Cassa</th></tr></thead>
          <tbody>
            {moves.map((m) => {
              run += Number(m.amount);
              return (
                <tr key={m.id}>
                  <td>{m.season}</td>
                  <td>{m.virtual && m.kind === 'stipendi' ? 'Contratto' : KIND[m.kind] || m.kind}{m.race_id && <div className="muted small">{raceName(m.race_id) || ''}</div>}</td>
                  <td className="small">{m.note}</td>
                  <td className={`num ${m.amount >= 0 ? 'pos' : 'neg'}`}>{m.amount >= 0 ? '+' : ''}{fmt(m.amount)}</td>
                  <td className="num">{fmt(run)}</td>
                </tr>
              );
            })}
            {!moves.length && <tr><td colSpan={5} className="muted">Nessun movimento.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Page() {
  return <Shell>{(ctx) => <Team {...ctx} />}</Shell>;
}

'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import Shell from '@/components/Shell';
import { useLeague, fmt, teamCash, teamPoints } from '@/lib/useLeague';
import { COUNTRIES, WINDOWS } from '@/lib/rules';
import { teamForecast } from '@/lib/calc';
import { ForecastCard } from '@/components/league/Finance';
import Flag from '@/components/Flag';
import BikeArt from '@/components/BikeArt';

const KIND = {
  cassa_iniziale: 'Cassa iniziale', stipendi: 'Stipendi', gestione: 'Costi di gestione', taglio: 'Taglio', stagista: 'Stagista',
  premio_corsa: 'Premio corsa', bonus_nazionale: 'Sponsor nazionale · vittoria', bonus_speciale_nazionale: 'Sponsor nazionale · premio speciale',
  bonus_tecnico: 'Sponsor tecnico · bonus', bonus_maglia: 'Giorni in maglia', sponsor_principale: 'Sponsor principale',
  sponsor_tecnico: 'Sponsor tecnico', sponsor_nazionale: 'Sponsor nazionale', rettifica: 'Rettifica',
};

function Team({ session }) {
  const { id, teamId } = useParams();
  const { data, error } = useLeague(id, session.user.id);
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
        {t.tech_specialty && (
          <div style={{ background: 'rgba(255,255,255,0.92)', borderRadius: 8, padding: '6px 10px', margin: '14px 0 0', maxWidth: 420 }}>
            <BikeArt specialty={t.tech_specialty} primary={p} secondary={s2} brand={t.tech_brand || ''} width={400} />
          </div>
        )}
        <div className="row" style={{ marginTop: 14 }}>
          <span className="badge gold">Cassa {fmt(teamCash(ledger, t.id))} cr</span>
          <span className="badge">Punti {league.season}: {fmt(teamPoints(entries, t.id))}</span>
          <span className="badge">Sponsor: {t.sponsor_brand || '—'} ({t.sponsor_offer})</span>
          <span className="badge">Tecnico: {t.tech_brand || '—'} · {t.tech_specialty}</span>
        </div>
      </div>

      <h2>Situazione economica</h2>
      {(() => {
        const f = teamForecast({ team: t, contracts, settings, season: league.season, cash: teamCash(ledger, t.id) });
        return (
          <>
            <ForecastCard f={f} season={league.season} />
            <h3>Costo dei contratti</h3>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Corridore</th><th>Contratto</th><th className="num">Stipendio</th><th className="num">Costo {league.season}</th><th className="num">Costo {league.season + 1}</th></tr></thead>
                <tbody>
                  {f.righe.sort((a, b) => b.ora - a.ora).map(({ c, ora, poi }) => (
                    <tr key={c.id}>
                      <td>{c.riders?.name} {c.status === 'cut' && <span className="badge red">tagliato</span>}{c.status === 'expired' && <span className="badge">svincolato</span>}</td>
                      <td className="small">{c.start_season}–{c.start_season + c.years - 1}{c.joined_window !== 'inizio' && ` · ${WINDOWS[c.joined_window]}`}</td>
                      <td className="num">{fmt(c.salary_current)}</td>
                      <td className="num">{fmt(ora)}</td>
                      <td className="num">{poi ? fmt(poi) : '—'}</td>
                    </tr>
                  ))}
                  <tr><td colSpan={3}><b>Totale stipendi (con coefficiente ×{f.coeff})</b></td><td className="num"><b>{fmt(f.stipendiOra)}</b></td><td className="num"><b>{fmt(f.stipendiPoi)}</b></td></tr>
                </tbody>
              </table>
            </div>
          </>
        );
      })()}

      <h2>Rosa</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Corridore</th><th>Squadra reale</th><th className="num">Stipendio</th><th>Contratto</th><th className="num">Punti {league.season}</th></tr></thead>
          <tbody>
            {mine.map((c) => (
              <tr key={c.id}>
                <td>{c.riders?.name} <span className="muted small">{c.riders?.nationality}</span> {c.is_neopro && <span className="badge">neopro</span>} {c.is_stagiaire && <span className="badge">stagista</span>}</td>
                <td className="small">{c.riders?.pro_team}</td>
                <td className="num">{fmt(c.salary_current)}</td>
                <td className="small">{c.start_season}–{c.start_season + c.years - 1}{c.joined_window !== 'inizio' && ` · ${WINDOWS[c.joined_window]}`}</td>
                <td className="num">{fmt(pts.get(c.rider_id) || 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
                  <td>{KIND[m.kind] || m.kind}{m.race_id && <div className="muted small">{raceName(m.race_id) || ''}</div>}</td>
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

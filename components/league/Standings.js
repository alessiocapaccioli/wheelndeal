'use client';
import Link from 'next/link';
import { COUNTRIES } from '@/lib/rules';
import { fmt, teamCash, teamPoints } from '@/lib/useLeague';
import { plannedSpend } from '@/lib/calc';

export default function Standings({ league, settings, teams, contracts, ledger, entries }) {
  if (!teams.length) return <div className="card muted">Nessuna squadra ancora. Il commissario le crea nella scheda Squadre.</div>;
  const rows = teams.map((t) => {
    const coeff = settings.nazioni[t.country]?.coeff ?? 1;
    return {
      t,
      punti: teamPoints(entries, t.id),
      cassa: teamCash(ledger, t.id),
      spesa: plannedSpend(contracts.filter((c) => c.team_id === t.id), settings, league.season, coeff),
      rosa: contracts.filter((c) => c.team_id === t.id && c.status === 'active' && !c.is_stagiaire).length,
    };
  });
  const byPoints = [...rows].sort((a, b) => b.punti - a.punti);
  const byCash = [...rows].sort((a, b) => b.cassa - a.cassa);
  return (
    <>
      <h2>Classifica a punti</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Squadra</th><th className="num">Punti</th><th className="num">Rosa</th></tr></thead>
          <tbody>
            {byPoints.map((r, i) => (
              <tr key={r.t.id}>
                <td>{i + 1}</td>
                <td><span className="flag">{COUNTRIES[r.t.country]?.flag}</span> <Link href={`/lega/${league.id}/squadra/${r.t.id}`}>{r.t.name}</Link></td>
                <td className="num"><b>{fmt(r.punti)}</b></td>
                <td className="num">{r.rosa}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>Classifica economica</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th>#</th><th>Squadra</th><th className="num">Cassa</th><th className="num">Spesa prevista {league.season}</th><th className="num">Margine</th></tr></thead>
          <tbody>
            {byCash.map((r, i) => (
              <tr key={r.t.id}>
                <td>{i + 1}</td>
                <td><span className="flag">{COUNTRIES[r.t.country]?.flag}</span> {r.t.name}</td>
                <td className="num"><b>{fmt(r.cassa)}</b></td>
                <td className="num">{fmt(r.spesa)}</td>
                <td className={`num ${r.cassa - r.spesa >= 0 ? 'pos' : 'neg'}`}>{fmt(r.cassa - r.spesa)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">La spesa prevista comprende gli stipendi della stagione (moltiplicati per il coefficiente del Paese) e i costi di gestione. Viene addebitata alla chiusura della stagione.</p>
    </>
  );
}

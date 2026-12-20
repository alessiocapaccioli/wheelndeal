'use client';
import Link from 'next/link';
import { COUNTRIES } from '@/lib/rules';
import { fmt, teamCash, teamPoints } from '@/lib/useLeague';
import { plannedSpend } from '@/lib/calc';
import Flag from '@/components/Flag';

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
                <td><Flag code={r.t.country} /> <Link href={`/lega/${league.id}/squadra/${r.t.id}`}>{r.t.name}</Link></td>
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
          <thead><tr><th>#</th><th>Squadra</th><th className="num">Costi {league.season} già scalati</th><th className="num">Cassa disponibile</th></tr></thead>
          <tbody>
            {byCash.map((r, i) => (
              <tr key={r.t.id}>
                <td>{i + 1}</td>
                <td><Flag code={r.t.country} /> {r.t.name}</td>
                <td className="num">{fmt(r.spesa)}</td>
                <td className={`num ${r.cassa >= 0 ? 'pos' : 'neg'}`}><b>{fmt(r.cassa)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small">I costi comprendono gli stipendi della stagione (moltiplicati per il coefficiente del Paese) e i costi di gestione. Sono già scalati dalla cassa: la cassa disponibile è quella che si può spendere sul mercato.</p>
    </>
  );
}

'use client';
import Link from 'next/link';
import { CATEGORY_LABEL } from '@/lib/rules';

export default function Races({ league, races, entries, ledger, teams }) {
  if (!races.length) return <div className="card muted">Nessuna corsa nel calendario {league.season}. L'amministratore del sito la aggiunge da "Corridori e corse".</div>;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Data</th><th>Corsa</th><th>Cat.</th><th className="num">Squadre schierate</th><th>Stato</th></tr></thead>
        <tbody>
          {races.map((r) => {
            const schierate = new Set(entries.filter((e) => e.race_id === r.id).map((e) => e.team_id)).size;
            const calcolata = ledger.some((l) => l.race_id === r.id);
            return (
              <tr key={r.id}>
                <td>{new Date(r.start_date).toLocaleDateString('it-IT', { day: '2-digit', month: 'short' })}</td>
                <td><Link href={`/lega/${league.id}/corsa/${r.id}`}>{r.name}</Link> {r.is_stage_race && <span className="muted small">a tappe</span>}</td>
                <td>{CATEGORY_LABEL[r.category]}</td>
                <td className="num">{schierate}/{teams.length}</td>
                <td>{calcolata ? <span className="badge green">Premi calcolati</span> : schierate ? <span className="badge">In corso</span> : <span className="muted small">—</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

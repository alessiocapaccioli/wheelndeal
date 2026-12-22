'use client';
import Link from 'next/link';
import { COUNTRIES } from '@/lib/rules';
import { fmt, teamCash, sum } from '@/lib/useLeague';
import { teamForecast, teamBudget } from '@/lib/calc';
import Flag from '@/components/Flag';

const cls = (n) => (n >= 0 ? 'pos' : 'neg');

export function ForecastCard({ f, season }) {
  return (
    <div className="grid">
      <div className="card">
        <div className="muted small">Stagione {season} · già scalato dalla cassa</div>
        <div className="kpi">{fmt(-(f.stipendiOra + f.gestione))} cr</div>
        <div className="small">Stipendi {fmt(f.stipendiOra)} + gestione {fmt(f.gestione)} (coeff. ×{f.coeff})</div>
        <div className="small">Sponsor in arrivo a fine anno: <b className="pos">+{fmt(f.entrateFisse)}</b></div>
      </div>
      <div className="card">
        <div className="muted small">Cassa prevista a fine {season}</div>
        <div className={`kpi ${cls(f.cassaFine)}`}>{fmt(f.cassaFine)} cr</div>
        <div className="small">Senza i premi e i bonus delle corse ancora da correre.</div>
      </div>
      <div className="card">
        <div className="muted small">Stagione {season + 1} · già impegnato</div>
        <div className="kpi">{fmt(-f.impegniPoi)} cr</div>
        <div className="small">Pluriennali e tagli {fmt(f.stipendiPoi)} + gestione {fmt(f.gestione)}</div>
        <div className="small">Disponibile per il mercato {season + 1}: <b className={cls(f.disponibilePoi)}>{fmt(f.disponibilePoi)} cr</b></div>
      </div>
    </div>
  );
}

export default function Finance({ league, settings, teams, contracts, ledger }) {
  if (!teams.length) return <div className="card muted">Nessuna squadra ancora.</div>;
  const season = league.season;
  const rows = teams.map((t) => {
    const cash = teamCash(ledger, t.id);
    const all = ledger.filter((l) => l.team_id === t.id);
    const mine = all.filter((l) => l.season === season);
    return {
      t, cash,
      inizio: sum(all.filter((l) => l.season < season || (l.season === season && l.kind === 'cassa_iniziale')), (l) => l.amount),
      gestione: sum(mine.filter((l) => l.kind === 'gestione'), (l) => l.amount),
      contratti: sum(mine.filter((l) => ['stipendi', 'stagista', 'taglio'].includes(l.kind)), (l) => l.amount),
      premi: sum(mine.filter((l) => ['premio_corsa', 'premio_risultato', 'bonus_nazionale', 'bonus_speciale_nazionale', 'bonus_tecnico', 'bonus_maglia'].includes(l.kind)), (l) => l.amount),
      f: teamForecast({ team: t, contracts, settings, season, cash }),
      b: teamBudget({ ledger, team: t, season, settings, window: league.market_open ? league.market_window || 'inizio' : 'inizio' }),
    };
  }).sort((a, b) => b.cash - a.cash);

  return (
    <>
      <p className="small muted">
        Cassa attuale e previsione di ogni squadra. Stipendi e costi di gestione sono scalati subito: a inizio stagione e a ogni ingaggio. Premi e bonus delle corse arrivano dopo ogni corsa; le parti fisse degli sponsor a fine anno, per la stagione successiva.
        Gli adeguamenti dei pluriennali si calcolano a fine stagione e non sono ancora compresi. Clicca su una squadra per vedere tutti i movimenti.
      </p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Squadra</th>
              <th className="num">Cassa iniziale {season}</th>
              <th className="num">Gestione</th>
              <th className="num">Contratti</th>
              <th className="num">Premi e bonus</th>
              <th className="num">Cassa attuale</th>
              <th className="num">Max contratti inizio stagione</th>
              <th className="num">Ancora spendibili</th>
              <th className="num">Sponsor fissi (fine anno)</th>
              <th className="num">Cassa prevista fine {season}</th>
              <th className="num">Impegni {season + 1}</th>
              <th className="num">Disponibile {season + 1}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ t, cash, inizio, gestione, contratti, premi, f, b }) => (
              <tr key={t.id}>
                <td><Flag code={t.country} /> <Link href={`/lega/${league.id}/squadra/${t.id}`}>{t.name}</Link></td>
                <td className="num">{fmt(inizio)}</td>
                <td className="num neg">{fmt(gestione)}</td>
                <td className="num neg">{fmt(contratti)}</td>
                <td className="num pos">+{fmt(premi)}</td>
                <td className="num"><b>{fmt(cash)}</b></td>
                <td className="num">{fmt(b.maxInizio)}<div className="muted small">{fmt(b.maxInizioNom)} di stipendi</div></td>
                <td className={`num ${cls(b.residuo)}`}><b>{fmt(b.residuo)}</b><div className="muted small">{fmt(b.residuoNom)} di stipendi</div></td>
                <td className="num pos">+{fmt(f.entrateFisse)}</td>
                <td className={`num ${cls(f.cassaFine)}`}><b>{fmt(f.cassaFine)}</b></td>
                <td className="num neg">{fmt(-f.impegniPoi)}</td>
                <td className={`num ${cls(f.disponibilePoi)}`}><b>{fmt(f.disponibilePoi)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

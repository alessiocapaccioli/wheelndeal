import { fmt } from '@/lib/useLeague';
import { WINDOWS } from '@/lib/rules';

/** Crediti massimi per i contratti: a inizio stagione (dopo la gestione) e residui. */
export default function BudgetInfo({ b, compact = false }) {
  const finestra = b.window !== 'inizio' && b.f !== 1;
  if (compact) {
    return (
      <div className="small" style={{ marginTop: 6, lineHeight: 1.5 }}>
        <div>Max contratti a inizio stagione: <b>{fmt(b.maxInizio)} cr</b> <span className="muted">({fmt(b.maxInizioNom)} di stipendi)</span></div>
        <div>Ancora spendibili: <b className={b.residuo >= 0 ? 'pos' : 'neg'}>{fmt(b.residuo)} cr</b> <span className="muted">({fmt(b.residuoNom)} di stipendi{finestra ? `, ${fmt(b.residuoNomFinestra)} se firmati ${WINDOWS[b.window].toLowerCase()}` : ''})</span></div>
      </div>
    );
  }
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Crediti per i contratti</h3>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
        <div>
          <div className="muted small">Massimo a inizio stagione</div>
          <div className="kpi">{fmt(b.maxInizio)} cr</div>
          <div className="small muted">cassa iniziale {fmt(b.inizio)} − gestione {fmt(b.gestione)} · pari a {fmt(b.maxInizioNom)} cr di stipendi (÷ {String(b.coeff).replace('.', ',')})</div>
        </div>
        <div>
          <div className="muted small">Ancora spendibili</div>
          <div className={`kpi ${b.residuo >= 0 ? 'pos' : 'neg'}`}>{fmt(b.residuo)} cr</div>
          <div className="small muted">pari a {fmt(b.residuoNom)} cr di stipendi{finestra ? ` · ${fmt(b.residuoNomFinestra)} se firmati ${WINDOWS[b.window].toLowerCase()} (pro-rata ×${String(b.f).replace('.', ',')})` : ''}</div>
        </div>
      </div>
      <div className="small muted" style={{ marginTop: 8 }}>Stipendi = valore da contratto. Il costo in cassa è lo stipendio × coefficiente del Paese; i premi incassati durante l'anno aumentano i crediti spendibili.</div>
    </div>
  );
}

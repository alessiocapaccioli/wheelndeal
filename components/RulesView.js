'use client';
import { DEFAULT_SETTINGS } from '@/lib/rules';
import { RULES_HTML, RULES_VERSION } from '@/lib/regolamentoHtml';

const LABELS = {
  cassa_iniziale: 'Cassa iniziale', stipendio_minimo: 'Stipendio minimo', gestione_base: 'Costi di gestione',
  corridori_schierati: 'Corridori schierati', rosa_min: 'Rosa minima', rosa_max: 'Rosa massima', rosa_max_neopro: 'Rosa massima con neopro',
  under25_min: 'Under 25 minimi', tagli_max_stagione: 'Tagli massimi a stagione', taglio_quota_anni_successivi: 'Costo taglio anni successivi',
  'pro_rata_finestre.giro': 'Arrivi prima del Giro', 'pro_rata_finestre.tour': 'Arrivi prima del Tour', 'pro_rata_finestre.vuelta': 'Arrivi prima della Vuelta',
  'adeguamento.soglia': 'Soglia adeguamento', 'adeguamento.divisore': 'Divisore adeguamento', 'adeguamento.arrotondamento': 'Arrotondamento adeguamento',
  'sponsor_tecnico.fisso': 'Sponsor tecnico, fisso',
};
const flat = (o, pre = '') => Object.entries(o || {}).flatMap(([k, v]) =>
  v && typeof v === 'object' && !Array.isArray(v) ? flat(v, `${pre}${k}.`) : [[`${pre}${k}`, Array.isArray(v) ? v.join(', ') : v]]);
const show = (v) => (typeof v === 'number' ? v.toLocaleString('it-IT') : String(v ?? '—'));

/** Regolamento ufficiale (versione in lib/regolamentoHtml.js) e, dentro una lega, le regole che la lega ha cambiato. */
export default function RulesView({ settings, leagueName }) {
  const def = Object.fromEntries(flat(DEFAULT_SETTINGS));
  const diffs = settings
    ? flat(settings).filter(([k, v]) => k in def && String(def[k]) !== String(v) && !/nota$|obiettivo$|tipo$|categorie/.test(k))
    : [];
  return (
    <div className="rules">
      <div className="card">
        <div className="row">
          <div>
            <h2 style={{ margin: 0 }}>Regolamento{leagueName ? ` · ${leagueName}` : ''}</h2>
            <div className="small muted">Versione {RULES_VERSION}</div>
          </div>
          <span className="spacer" />
          <a className="btn" href="/regolamento.pdf" download="Regolamento_Wheelndeal_v1.2.pdf" style={{ color: '#fff' }}>Scarica il PDF</a>
        </div>
      </div>
      {leagueName && (diffs.length ? (
        <div className="alert warn">
          <b>Questa lega ha cambiato alcune regole</b> rispetto al regolamento standard:
          <ul style={{ margin: '6px 0 0' }}>
            {diffs.slice(0, 30).map(([k, v]) => <li key={k}>{LABELS[k] || k.replace(/\./g, ' › ').replace(/_/g, ' ')}: {show(def[k])} → <b>{show(v)}</b></li>)}
          </ul>
        </div>
      ) : <div className="alert ok">Questa lega usa il regolamento standard, senza modifiche.</div>)}
      <div className="card doc" dangerouslySetInnerHTML={{ __html: RULES_HTML }} />
      <p className="small muted">Wheel ’n’ Deal è un progetto indipendente e non è affiliato a Fantacycling s.r.l.</p>
    </div>
  );
}

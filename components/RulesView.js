'use client';
import { allocInt, splitFor } from '@/lib/calc';
import { COUNTRIES, CATEGORY_LABEL, SPONSOR_BRANDS, TECH_BRANDS } from '@/lib/rules';

const pct = (x) => `${Math.round((x ?? 0) * 100)}%`;
const n = (x) => (x ?? 0).toLocaleString('it-IT');

const HOME = {
  IT: 'Strade Bianche, Tirreno-Adriatico, Milano-Sanremo, Giro d\'Italia, Il Lombardia',
  FR: 'Parigi-Nizza, Parigi-Roubaix, Tour Auvergne-Rhône-Alpes, Tour de France, Bretagne Classic',
  BE: 'Omloop, E3, Gand-Wevelgem, Dwars door Vlaanderen, Giro delle Fiandre, Freccia Vallone, Liegi, Renewi Tour',
  ES: 'Volta a Catalunya, Itzulia, San Sebastián, Vuelta',
  CH: 'Tour de Romandie, Tour de Suisse',
  XX: 'nessuna',
};

/** Regolamento completo, con i numeri presi dalle regole (della lega o standard). */
export default function RulesView({ settings: s, nTeams, leagueName }) {
  const sizes = nTeams && ![6, 7, 8].includes(nTeams) ? [nTeams] : [6, 7, 8];
  return (
    <div className="rules">
      <div className="card">
        <div className="row">
          <div>
            <h2 style={{ margin: 0 }}>Regolamento{leagueName ? ` · ${leagueName}` : ''}</h2>
            <div className="small muted">{leagueName ? 'Con i valori impostati in questa lega.' : 'Valori standard: ogni lega può modificarli nelle Impostazioni.'}</div>
          </div>
          <span className="spacer" />
          <a className="btn" href="/regolamento.pdf" download style={{ color: '#fff' }}>Scarica il PDF</a>
        </div>
      </div>

      <h2>1. Principi</h2>
      <ul>
        <li><b>Punteggi:</b> si usano i punti di Fantacycling dei corridori schierati. Questo regolamento aggiunge la parte gestionale ed economica.</li>
        <li><b>Calendario:</b> le corse WorldTour del calendario di Fantacycling, compresi Mondiali ed Europei.</li>
        <li><b>Cassa iniziale:</b> ogni squadra parte con <b>{n(s.cassa_iniziale)} crediti</b>. Dalla seconda stagione si riparte dalla cassa con cui si è chiusa la precedente.</li>
        <li><b>Classifica:</b> la classifica principale è la somma dei punti Fantacycling.</li>
      </ul>

      <h2>2. La rosa</h2>
      <ul>
        <li><b>Dimensione:</b> minimo {s.rosa_min} corridori, massimo {s.rosa_max}. Il massimo sale a {s.rosa_max_neopro} se i posti in più vanno a neoprofessionisti.</li>
        <li><b>Under 25:</b> almeno {s.under25_min} corridori sotto i 25 anni al 1° gennaio della stagione.</li>
        <li><b>Neopro:</b> corridore al primo anno di contratto in una WorldTeam o ProTeam. Il suo primo contratto dura 2 anni.</li>
        <li><b>Esclusiva:</b> ogni corridore appartiene a una sola squadra della lega.</li>
      </ul>

      <h2>3. Formazione per ogni corsa</h2>
      <ul>
        <li>Si schierano <b>{s.corridori_schierati} corridori</b> in ogni corsa, scelti tra quelli in rosa.</li>
        <li>La formazione si consegna prima della partenza. Nelle corse a tappe non si cambia: un ritirato non viene sostituito.</li>
        <li>Valgono i punti Fantacycling dei corridori schierati.</li>
      </ul>

      <h2>4. Nazione di affiliazione</h2>
      <p>Ogni squadra sceglie il Paese di registrazione, che vale 3 stagioni. Il coefficiente moltiplica stipendi e costi di gestione; lo sponsor nazionale paga un fisso e dei bonus per i risultati nelle corse di casa.</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Paese</th><th className="num">Coeff.</th><th className="num">Fisso</th><th>Corse di casa</th><th className="num">Bonus vittoria*</th><th>Premio speciale</th></tr></thead>
          <tbody>
            {Object.entries(COUNTRIES).map(([k, c]) => {
              const z = s.nazioni[k] || {};
              return (
                <tr key={k}>
                  <td>{c.flag} {c.nome}</td><td className="num">×{String(z.coeff).replace('.', ',')}</td><td className="num">{z.fisso} cr</td>
                  <td className="small">{HOME[k]}</td><td className="num">{z.bonus_vittoria ? `${z.bonus_vittoria} cr` : '—'}</td>
                  <td className="small">{z.speciale ? `+${z.speciale.cr} cr · ${z.speciale.nota}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small muted">* Per ogni vittoria di tappa o di corsa di un corridore schierato in una corsa di casa; doppio se il vincitore è connazionale della squadra.</p>

      <h2>5. Contratti</h2>
      <h3>5.1 Stipendio</h3>
      <ul>
        <li>Non esiste il prezzo del cartellino: l'offerta all'asta è lo <b>stipendio annuo</b>. Minimo {s.stipendio_minimo} cr.</li>
        <li>Durata a scelta: 1, 2 o 3 anni. Lo stipendio è uguale all'offerta, qualunque sia la durata.</li>
        <li><b>Monte ingaggi</b> = somma degli stipendi × coefficiente del Paese, compresi i corridori tagliati nella stagione.</li>
        <li><b>Nessun tetto:</b> l'unico limite è la cassa. Monte ingaggi + costi di gestione non possono superare la cassa disponibile.</li>
      </ul>
      <h3>5.2 Adeguamento dei pluriennali</h3>
      <ul>
        <li>A fine stagione, solo per i corridori pagati <b>meno di {s.adeguamento.soglia} cr</b>: aumento = punti realizzati ÷ (stipendio × {s.adeguamento.divisore}), arrotondato per {s.adeguamento.arrotondamento === 'su' ? 'eccesso' : 'difetto'}.</li>
        <li>Esempio: stipendio 14, 2.500 punti → 2.500 ÷ 140 = 17,9 → +{s.adeguamento.arrotondamento === 'su' ? 18 : 17}: nuovo stipendio {14 + (s.adeguamento.arrotondamento === 'su' ? 18 : 17)}.</li>
        <li>I neopro sono esclusi per tutto il primo contratto.</li>
        <li>La squadra può rifiutare l'adeguamento e svincolare il corridore senza penale.</li>
      </ul>
      <h3>5.3 Tagli e scambi</h3>
      <ul>
        <li>Solo durante le finestre di mercato, massimo <b>{s.tagli_max_stagione} tagli</b> a stagione.</li>
        <li>Lo stipendio della stagione in corso resta da pagare per intero; per gli anni successivi si paga il {pct(s.taglio_quota_anni_successivi)}. Tutto × coefficiente del Paese.</li>
        <li>Il corridore tagliato non può tornare nella stessa squadra fino alla stagione successiva.</li>
        <li>Gli scambi sono liberi nelle finestre di mercato: i contratti passano invariati.</li>
      </ul>
      <h3>5.4 Finestre di mercato</h3>
      <ul>
        <li>Asta di inizio stagione, poi tre finestre: <b>prima del Giro, prima del Tour, prima della Vuelta</b>. Le apre e chiude il commissario.</li>
        <li>Chi arriva a stagione in corso paga solo la parte di stagione che resta: {pct(s.pro_rata_finestre.giro)} prima del Giro, {pct(s.pro_rata_finestre.tour)} prima del Tour, {pct(s.pro_rata_finestre.vuelta)} prima della Vuelta.</li>
        <li>In una finestra si può spendere il margine di inizio stagione più i premi già incassati.</li>
      </ul>

      <h2>6. Entrate</h2>
      <h3>6.1 Sponsor principale</h3>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Offerta</th><th className="num">Fisso</th><th className="num">Bonus</th><th>Obiettivo</th><th>Marchi</th></tr></thead>
          <tbody>
            {['prudente', 'equilibrata', 'ambiziosa'].map((o) => (
              <tr key={o}>
                <td style={{ textTransform: 'capitalize' }}><b>{o}</b></td>
                <td className="num">{s.sponsor_principale[o].fisso} cr</td>
                <td className="num">{s.sponsor_principale[o].bonus ? `+${s.sponsor_principale[o].bonus} cr` : '—'}</td>
                <td className="small">{s.sponsor_principale[o].obiettivo}</td>
                <td className="small">{SPONSOR_BRANDS[o].join(' · ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Ogni marchio va a una sola squadra. Il nome della squadra deve contenere lo sponsor principale.</p>
      <h3>6.2 Sponsor tecnico</h3>
      <p>Parte fissa <b>{s.sponsor_tecnico.fisso} cr</b> più un bonus legato alla specialità, solo per corridori schierati:</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Specialità</th><th>Bonus</th><th>Marchi</th></tr></thead>
          <tbody>
            <tr><td>⛰ Salita</td><td className="small">Vittoria finale della classifica scalatori: {s.sponsor_tecnico.salita.grande_giro} cr nei Grandi Giri, {s.sponsor_tecnico.salita.altre} cr nelle altre corse a tappe</td><td className="small">{TECH_BRANDS.salita.join(' · ')}</td></tr>
            <tr><td>⚡ Volata</td><td className="small">Vittoria finale della classifica a punti: {s.sponsor_tecnico.volata.grande_giro} cr nei Grandi Giri, {s.sponsor_tecnico.volata.altre} cr nelle altre</td><td className="small">{TECH_BRANDS.volata.join(' · ')}</td></tr>
            <tr><td>⏱ Crono</td><td className="small">{s.sponsor_tecnico.crono} cr per ogni cronometro individuale vinta (prologhi e Mondiale compresi)</td><td className="small">{TECH_BRANDS.crono.join(' · ')}</td></tr>
            <tr><td>🪨 Classiche</td><td className="small">{s.sponsor_tecnico.classiche} cr per ogni corsa di un giorno in linea vinta</td><td className="small">{TECH_BRANDS.classiche.join(' · ')}</td></tr>
          </tbody>
        </table>
      </div>
      <h3>6.3 Premi corse</h3>
      <p>Ogni corsa ha un montepremi che si divide tra le squadre in base ai punti fatti in quella corsa. In caso di parità le squadre si dividono i premi delle posizioni occupate.</p>
      {sizes.map((size) => {
        const sp = splitFor(size, s);
        return (
          <div key={size} style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 16 }}>Lega da {size} squadre</h3>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Categoria</th>{sp.map((_, i) => <th key={i} className="num">{i + 1}°</th>)}<th className="num">Totale</th></tr></thead>
                <tbody>
                  {Object.entries(CATEGORY_LABEL).map(([k, v]) => {
                    const m = s.montepremi[k] ?? 0;
                    return <tr key={k}><td>{v}</td>{allocInt(m, sp).map((x, i) => <td key={i} className="num">{x}</td>)}<td className="num"><b>{m}</b></td></tr>;
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
      <h3>6.4 Giorni in maglia</h3>
      <ul><li>{s.bonus_maglia_leader.grande_giro} cr per ogni giorno di maglia di leader in un Grande Giro, {s.bonus_maglia_leader.altre} cr nelle altre corse a tappe.</li></ul>

      <h2>7. Uscite e bilancio</h2>
      <ul>
        <li><b>Stipendi</b> × coefficiente del Paese, compresi i tagliati.</li>
        <li><b>Costi di gestione:</b> {s.gestione_base} cr × coefficiente del Paese.</li>
        <li>Premi e bonus si accreditano dopo ogni corsa; stipendi, gestione e sponsor fissi alla chiusura della stagione.</li>
        <li><b>Cassa finale</b> = cassa iniziale + sponsor + premi + bonus − stipendi − gestione. Diventa la cassa della stagione successiva.</li>
        <li><b>Cassa negativa:</b> la squadra non può ingaggiare e deve tagliare o cedere corridori finché non torna in pari.</li>
      </ul>
      <p className="small muted" style={{ marginTop: 24 }}>Wheel and Deal è un progetto indipendente e non è affiliato a Fantacycling s.r.l.</p>
    </div>
  );
}

// Rose di prova per provare l'importazione: corridori a caso, stipendi in base alla quotazione,
// entro i crediti massimi di inizio stagione di ogni squadra.
const ageAt = (birth, season) => (birth ? season - Number(String(birth).slice(0, 4)) : null);

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function buildTestRosters({ teams, riders, settings, season, takenIds = new Set() }) {
  const pool = shuffle(riders.filter((r) => r.pro_team && !takenIds.has(r.id)));
  const used = new Set();
  const take = (pred) => { const r = pool.find((x) => !used.has(x.id) && pred(x)); if (r) used.add(r.id); return r; };
  const out = [['Squadra', 'Corridore', 'Stipendio', 'Anni', 'Neopro', 'Stagista', 'Finestra']];
  for (const t of teams) {
    const coeff = settings.nazioni[t.country]?.coeff ?? 1;
    const budget = Math.floor(((settings.cassa_iniziale - settings.gestione_base * coeff) / coeff) * 0.9);
    const picks = [];
    for (let i = 0; i < settings.under25_min; i++) { const r = take((x) => { const a = ageAt(x.birth_date, season); return a != null && a < 25; }); if (r) picks.push(r); }
    const neo = take((x) => x.first_pro_season === season);
    if (neo) picks.push(neo);
    while (picks.length < settings.rosa_min) { const r = take(() => true); if (!r) break; picks.push(r); }
    // stipendi: minimo per tutti, il resto diviso in base alla quotazione (con un po' di caso)
    const w = picks.map((r) => Math.pow(Number(r.fc_price) || 1, 1.6) * (0.6 + Math.random() * 0.8));
    const tot = w.reduce((s, x) => s + x, 0);
    const extra = Math.max(0, budget - picks.length * settings.stipendio_minimo);
    picks.forEach((r, i) => {
      const sal = settings.stipendio_minimo + Math.floor((w[i] / tot) * extra);
      const isNeo = r === neo;
      out.push([t.name, r.name, sal, isNeo ? 2 : 1 + Math.floor(Math.random() * 3), isNeo ? 'SI' : 'NO', 'NO', 'inizio']);
    });
  }
  return out;
}

// Regole di default di una nuova lega (dal regolamento, bozza 7).
// Ogni lega ne salva una copia in leagues.settings e può modificarla.
export const DEFAULT_SETTINGS = {
  cassa_iniziale: 500,
  stipendio_minimo: 1,
  gestione_base: 45,
  rosa_min: 27,
  rosa_max: 28,
  rosa_max_neopro: 30,
  under25_min: 3,
  corridori_schierati: 9,
  tagli_max_stagione: 3,
  taglio_quota_anni_successivi: 0.5,
  costo_stagista: 1,
  pro_rata_finestre: { inizio: 1, giro: 0.7, tour: 0.5, vuelta: 0.3 },
  // Adeguamento dei pluriennali (regolamento 5.2): solo per stipendi sotto la soglia;
  // aumento = punti della stagione / (stipendio × divisore)
  adeguamento: { soglia: 16, divisore: 10, arrotondamento: 'giu' },
  // premio di classifica della corsa: metà del montepremi della versione 1.0
  montepremi: { '1': 50, '2': 43, '2.5': 18, '3': 11, '4': 8, '5': 6 },
  // premi per i risultati dei corridori schierati, per categoria (regolamento 1.2)
  // generale: premi della classifica finale dal 1° in giù; vittoria: corse di un giorno; tappa: ogni tappa vinta
  premi_risultati: {
    '1': { generale: [30, 15, 10], tappa: 3 },
    '2': { generale: [25, 12, 8], tappa: 2 },
    '2.5': { vittoria: 15 },
    '3': { generale: [8], vittoria: 8, tappa: 1 },
    '4': { generale: [5], vittoria: 5, tappa: 1 },
    '5': { generale: [3], vittoria: 3, tappa: 0 },
  },
  ripartizione: {
    '6': [32, 23, 17, 13, 9, 6],
    '7': [30, 22, 16, 12, 9, 7, 4],
    '8': [28, 20, 15, 12, 9, 7, 5, 4],
  },
  bonus_maglia_leader: { grande_giro: 2, altre: 1 },
  nazioni: {
    IT: { coeff: 1.15, fisso: 22, bonus_vittoria: 5, speciale: { tipo: 'gc', categorie: ['2'], cr: 35, nota: 'maglia rosa finale' } },
    FR: { coeff: 1.15, fisso: 22, bonus_vittoria: 5, speciale: { tipo: 'gc', categorie: ['1'], cr: 35, nota: 'maglia gialla finale' } },
    BE: { coeff: 1.05, fisso: 17, bonus_vittoria: 4, speciale: { tipo: 'vittoria', categorie: ['2.5'], cr: 22, nota: 'vittoria al Fiandre o alla Liegi' } },
    ES: { coeff: 1.0, fisso: 14, bonus_vittoria: 4, speciale: { tipo: 'gc', categorie: ['2'], cr: 35, nota: 'maglia rossa finale' } },
    CH: { coeff: 1.0, fisso: 20, bonus_vittoria: 5, speciale: { tipo: 'gc', categorie: ['1', '2', '2.5', '3', '4', '5'], cr: 28, nota: 'vittoria finale a Romandia o Svizzera' } },
    XX: { coeff: 0.9, fisso: 28, bonus_vittoria: 0, speciale: null },
  },
  sponsor_principale: {
    prudente: { fisso: 250, bonus: 0, obiettivo: 'nessuno' },
    equilibrata: { fisso: 210, bonus: 70, obiettivo: 'almeno 5 vittorie WorldTour con corridori schierati' },
    ambiziosa: { fisso: 165, bonus: 155, obiettivo: 'podio finale in un Grande Giro o vittoria in una Cat. 2.5' },
  },
  sponsor_tecnico: {
    fisso: 35,
    salita: { grande_giro: 10, altre: 4 },
    volata: { grande_giro: 10, altre: 4 },
    crono: { grande_giro: 6, altre: 4 },
    classiche: { monumenti: 5, altre: 3 },
  },
};

export const COUNTRIES = {
  IT: { nome: 'Italia', flag: '🇮🇹' },
  FR: { nome: 'Francia', flag: '🇫🇷' },
  BE: { nome: 'Belgio', flag: '🇧🇪' },
  ES: { nome: 'Spagna', flag: '🇪🇸' },
  CH: { nome: 'Svizzera', flag: '🇨🇭' },
  XX: { nome: 'Altri Paesi', flag: '🌍' },
};

export const SPONSOR_BRANDS = {
  prudente: ['Assicurazioni Fenice', 'Crédit du Rhône', 'Brasserie Kempenaar', 'Aceites Sierra Morena', 'Alpenbank Zug', 'Nordhavn Shipping', 'Mulini Valdarno', 'Lanterna Previdenza'],
  equilibrata: ['Caffè Torre Pendente', 'Fromagerie Mont-Vert', 'Chocolaterie Brugeoise', 'Jamón Picos de Oro', 'Horlogerie du Jura', 'Polder Energie', 'Pastificio Monte Amiata', 'Tulipano Rent'],
  ambiziosa: ['Etrusca Energia', 'Mistral Télécom', 'Kempen Data', 'Andalus Solar', 'Matterhorn Capital', 'Gulf Horizon Air', 'Aurora Quantum', 'Fjord Hydrogen'],
};

export const TECH_BRANDS = {
  salita: ['Bianchi', 'Pinarello', 'Colnago', 'Wilier'],
  volata: ['Cipollini', 'Specialized', 'Giant', 'Merida'],
  crono: ['Cervélo', 'BMC', 'Look', 'Cannondale'],
  classiche: ['Ridley', 'Trek', 'Canyon', 'Lapierre'],
};

export const CATEGORY_LABEL = { '1': 'Cat. 1', '2': 'Cat. 2', '2.5': 'Cat. 2.5', '3': 'Cat. 3', '4': 'Cat. 4', '5': 'Cat. 5' };
export const WINDOWS = { inizio: 'Inizio stagione', giro: 'Prima del Giro', tour: 'Prima del Tour', vuelta: 'Prima della Vuelta' };

// Unisce le regole salvate in una lega con quelle di default (per le voci aggiunte dopo).
export function mergeSettings(saved) {
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const merge = (a, b) => {
    if (!isObj(a) || !isObj(b)) return b === undefined ? a : b;
    const out = { ...a };
    for (const k of Object.keys(b)) out[k] = merge(a[k], b[k]);
    return out;
  };
  const m = merge(DEFAULT_SETTINGS, saved || {});
  // la vecchia regola a fasce viene sostituita da quella del regolamento
  if (m.adeguamento.soglia == null) m.adeguamento = { ...DEFAULT_SETTINGS.adeguamento };
  for (const k of ['top10', 'top30', 'cap_totale']) delete m.adeguamento[k];
  // sponsor tecnico: crono e classiche erano un valore unico fino alla 1.2
  if (typeof m.sponsor_tecnico.crono === 'number') m.sponsor_tecnico.crono = { ...DEFAULT_SETTINGS.sponsor_tecnico.crono };
  if (typeof m.sponsor_tecnico.classiche === 'number') m.sponsor_tecnico.classiche = { ...DEFAULT_SETTINGS.sponsor_tecnico.classiche };
  for (const k of ['tappa_grande_giro', 'tappa', 'monumento', 'corsa_un_giorno', 'generale', 'podio_grande_giro']) delete m.premi_risultati[k];
  return m;
}

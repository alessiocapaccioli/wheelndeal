// Converte nazionalità scritte in modi diversi (Italia, ITA, Italy, IT...) nel codice a 2 lettere.
const MAP = {
  IT: ['it', 'ita', 'italia', 'italy', 'italiano', 'italiana'],
  FR: ['fr', 'fra', 'francia', 'france', 'francese'],
  BE: ['be', 'bel', 'belgio', 'belgium', 'belgique', 'belga'],
  ES: ['es', 'esp', 'spa', 'spagna', 'spain', 'españa', 'espana', 'spagnolo'],
  CH: ['ch', 'sui', 'swi', 'svizzera', 'switzerland', 'suisse', 'schweiz', 'svizzero'],
  NL: ['nl', 'ned', 'olanda', 'paesi bassi', 'netherlands'],
  DE: ['de', 'ger', 'germania', 'germany', 'deutschland'],
  GB: ['gb', 'gbr', 'uk', 'regno unito', 'great britain', 'united kingdom', 'inghilterra'],
  DK: ['dk', 'den', 'danimarca', 'denmark'],
  SI: ['si', 'slo', 'slovenia'],
  US: ['us', 'usa', 'stati uniti', 'united states'],
  AU: ['au', 'aus', 'australia'],
  CO: ['co', 'col', 'colombia'],
  NO: ['no', 'nor', 'norvegia', 'norway'],
  PT: ['pt', 'por', 'portogallo', 'portugal'],
  EC: ['ec', 'ecu', 'ecuador'],
  AT: ['at', 'aut', 'austria'],
  CA: ['ca', 'can', 'canada'],
  ER: ['er', 'eri', 'eritrea'],
  IE: ['ie', 'irl', 'irlanda', 'ireland'],
  NZ: ['nz', 'nzl', 'nuova zelanda', 'new zealand'],
  PL: ['pl', 'pol', 'polonia', 'poland'],
  CZ: ['cz', 'cze', 'repubblica ceca', 'czechia'],
  KZ: ['kz', 'kaz', 'kazakistan', 'kazakhstan'],
  LU: ['lu', 'lux', 'lussemburgo', 'luxembourg'],
  MX: ['mx', 'mex', 'messico', 'mexico'],
  ZA: ['za', 'rsa', 'sudafrica', 'south africa'],
};
const LOOKUP = {};
for (const [code, names] of Object.entries(MAP)) for (const n of names) LOOKUP[n] = code;

export function normalizeNationality(value) {
  if (value == null) return null;
  const v = String(value).trim().toLowerCase();
  if (!v) return null;
  if (LOOKUP[v]) return LOOKUP[v];
  return v.length <= 3 ? v.toUpperCase() : String(value).trim();
}

// Bandiera della nazione di affiliazione (immagine, così si vede bene anche su Windows).
const FILE = { IT: 'it', FR: 'fr', BE: 'be', ES: 'es', CH: 'ch', XX: 'world' };
const NAME = { IT: 'Italia', FR: 'Francia', BE: 'Belgio', ES: 'Spagna', CH: 'Svizzera', XX: 'Altri Paesi' };
export default function Flag({ code, size = 15 }) {
  const f = FILE[code];
  if (!f) return null;
  return <img className="flagimg" src={`/flags/${f}.png`} alt={NAME[code]} title={NAME[code]} style={{ height: size, width: code === 'CH' ? size : 'auto' }} />;
}

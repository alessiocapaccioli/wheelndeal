// Loghi dei marchi inventati per gli sponsor principali (disegni originali, nessun marchio reale).
// Ogni icona è disegnata in un quadrato 40×40.
const L = {
  'Assicurazioni Fenice': { c: '#d62a1c', icon: <><path d="M20 6c4 6 10 9 10 17a10 10 0 0 1-20 0c0-5 3-8 5-10 0 4 2 6 4 6-1-5 0-9 1-13z" /><path d="M20 22c2 2 4 3 4 6a4 4 0 0 1-8 0c0-2 2-3 4-6z" fill="#f5c302" /></> },
  'Crédit du Rhône': { c: '#1343a7', icon: <g fill="none" strokeWidth="3.5" strokeLinecap="round"><path d="M6 14q5-5 10 0t10 0t8-2" /><path d="M6 21q5-5 10 0t10 0t8-2" /><path d="M6 28q5-5 10 0t10 0t8-2" /></g> },
  'Brasserie Kempenaar': { c: '#b7791f', icon: <><rect x="9" y="13" width="17" height="20" rx="3" /><path d="M26 17h4a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-4" fill="none" strokeWidth="3" /><path d="M8 14c0-5 4-7 7-5 2-3 7-3 9 0 3-1 5 2 3 5z" fill="#fff8e1" /></> },
  'Aceites Sierra Morena': { c: '#3f6212', icon: <><ellipse cx="17" cy="24" rx="8" ry="10" transform="rotate(-20 17 24)" /><path d="M21 15c4-6 10-7 13-6-1 5-6 9-12 8" fill="#84cc16" /></> },
  'Alpenbank Zug': { c: '#0f766e', icon: <><path d="M4 32 16 12l6 9 4-6 10 17z" /><path d="M16 12l-4 7 4-2 3 3z" fill="#fff" /></> },
  'Nordhavn Shipping': { c: '#1e3a8a', icon: <g fill="none" strokeWidth="3.5" strokeLinecap="round"><circle cx="20" cy="9" r="3.5" /><path d="M20 13v20M12 18h16M8 24c1 6 6 9 12 9s11-3 12-9" /></g> },
  'Caffè Torre Pendente': { c: '#6b3e26', icon: <g transform="rotate(8 20 20)"><rect x="13" y="6" width="14" height="28" rx="2" /><g stroke="#fff8e1" strokeWidth="1.6"><path d="M13 12h14M13 17h14M13 22h14M13 27h14" /></g></g> },
  'Fromagerie Mont-Vert': { c: '#ca8a04', icon: <><path d="M5 28 33 13v15z" /><path d="M5 28 33 13 24 9z" fill="#fde68a" /><circle cx="22" cy="23" r="2.5" fill="#fff8e1" /><circle cx="28" cy="20" r="1.8" fill="#fff8e1" /><circle cx="15" cy="26" r="1.6" fill="#fff8e1" /></> },
  'Chocolaterie Brugeoise': { c: '#5b3a29', icon: <><rect x="7" y="8" width="26" height="24" rx="3" /><g stroke="#a47551" strokeWidth="2"><path d="M7 16h26M7 24h26M16 8v24M24 8v24" /></g></> },
  'Jamón Picos de Oro': { c: '#b45309', icon: <><path d="M3 32 14 12l7 11 5-7 11 16z" fill="#f5c302" /><path d="M14 12l-3 6 3-1 2 2z" fill="#fff" /></> },
  'Horlogerie du Jura': { c: '#334155', icon: <><circle cx="20" cy="20" r="14" fill="none" strokeWidth="3.5" /><path d="M20 11v9l6 4" fill="none" strokeWidth="3" strokeLinecap="round" /></> },
  'Polder Energie': { c: '#ea580c', icon: <><path d="M17 20h6l2 14h-10z" /><g strokeWidth="3.2" strokeLinecap="round"><path d="M20 19 10 9M20 19l10-10M20 19 10 29M20 19l10 10" /></g></> },
  'Etrusca Energia': { c: '#d9a21b', icon: <><circle cx="20" cy="20" r="6" /><circle cx="20" cy="20" r="11" fill="none" strokeWidth="3" /><g strokeWidth="3" strokeLinecap="round"><path d="M20 3v4M20 33v4M3 20h4M33 20h4M8 8l3 3M29 29l3 3M8 32l3-3M29 11l3-3" /></g></> },
  'Mistral Télécom': { c: '#0369a1', icon: <g fill="none" strokeWidth="3.2" strokeLinecap="round"><path d="M6 16h16a4 4 0 1 0-4-4" /><path d="M6 23h22a4 4 0 1 1-4 4" /><path d="M29 8a10 10 0 0 1 0 12M33 5a15 15 0 0 1 0 18" /></g> },
  'Kempen Data': { c: '#7c3aed', icon: <><g strokeWidth="2.6"><path d="M10 10h10v10h10M20 20v10H10" fill="none" /></g><circle cx="10" cy="10" r="3.5" /><circle cx="30" cy="20" r="3.5" /><circle cx="10" cy="30" r="3.5" /><circle cx="20" cy="20" r="3" /></> },
  'Andalus Solar': { c: '#c2410c', icon: <><path d="M8 26a12 12 0 0 1 24 0z" fill="#f5c302" /><g strokeWidth="2.6" strokeLinecap="round"><path d="M20 6v5M8 11l3 3M32 11l-3 3M3 24h4M33 24h4" /></g><path d="M4 30h32" strokeWidth="3" /></> },
  'Matterhorn Capital': { c: '#1f2937', icon: <><path d="M4 33 18 6l4 9 3-3 11 21z" /><path d="M18 6l-3 8 3-2 3 3z" fill="#fff" /></> },
  'Gulf Horizon Air': { c: '#0e7490', icon: <><circle cx="20" cy="24" r="7" fill="#f5c302" /><path d="M3 26h34" strokeWidth="2.5" /><path d="M5 18c10-1 20-6 31-12-6 8-14 13-27 15z" /></> },
  'Mulini Valdarno': { c: '#8a6d1f', icon: <><circle cx="20" cy="20" r="5" /><g strokeWidth="3" strokeLinecap="round"><path d="M20 4v11M20 25v11M4 20h11M25 20h11M9 9l7 7M24 24l7 7M9 31l7-7M24 16l7-7" /></g></> },
  'Lanterna Previdenza': { c: '#b91c1c', icon: <><path d="M15 14h10l3 20H12z" /><rect x="14" y="7" width="12" height="6" rx="1" fill="#f5c302" /><path d="M20 3l6 4H14z" /><g stroke="#fff" strokeWidth="2"><path d="M14 22h12M13 28h14" /></g></> },
  'Pastificio Monte Amiata': { c: '#a16207', icon: <><path d="M3 30 15 12l6 8 4-5 12 15z" /><g fill="none" stroke="#f5c302" strokeWidth="2.4" strokeLinecap="round"><path d="M8 34q4-3 8 0t8 0t8 0" /></g></> },
  'Tulipano Rent': { c: '#db2777', icon: <><path d="M11 9l4 5 5-7 5 7 4-5v8a9 9 0 0 1-18 0z" /><path d="M20 26v10" strokeWidth="3" /><path d="M20 33c-3-4-7-5-10-4 2 4 6 5 10 4z" fill="#16a34a" /></> },
  'Aurora Quantum': { c: '#6d28d9', icon: <><circle cx="20" cy="20" r="3.5" /><g fill="none" strokeWidth="2.6"><ellipse cx="20" cy="20" rx="15" ry="6" /><ellipse cx="20" cy="20" rx="15" ry="6" transform="rotate(60 20 20)" /><ellipse cx="20" cy="20" rx="15" ry="6" transform="rotate(-60 20 20)" /></g></> },
  'Fjord Hydrogen': { c: '#0891b2', icon: <><path d="M20 4c6 9 11 15 11 21a11 11 0 0 1-22 0c0-6 5-12 11-21z" /><g stroke="#fff" strokeWidth="2.8" strokeLinecap="round"><path d="M15 20v10M25 20v10M15 25h10" /></g></> },
};

export const hasLogo = (brand) => Boolean(L[brand]);

/** Icona del marchio. color: colore forzato (es. bianco sulla maglia scura). */
export function SponsorIcon({ brand, size = 40, color }) {
  const l = L[brand];
  if (!l) return null;
  const c = color || l.c;
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} fill={c} stroke={c} strokeWidth="0" style={{ flex: 'none' }}>
      {l.icon}
    </svg>
  );
}

/** Logo completo: icona del marchio + nome (quello personalizzato dal manager, se c'è). */
export default function SponsorLogo({ brand, label, size = 36 }) {
  if (!brand && !label) return null;
  const l = L[brand];
  const text = (label || brand).trim();
  const words = text.split(' ');
  const main = words.length > 1 ? words.slice(1).join(' ') : text;
  const pre = words.length > 1 ? words[0] : '';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <SponsorIcon brand={brand} size={size} />
      <span style={{ lineHeight: 1 }}>
        {pre && <span style={{ display: 'block', fontSize: size * 0.28, letterSpacing: 1.5, textTransform: 'uppercase', color: l?.c || '#141414', fontWeight: 700 }}>{pre}</span>}
        <span style={{ display: 'block', fontSize: size * 0.48, fontWeight: 900, textTransform: 'uppercase', color: '#141414', letterSpacing: 0.5 }}>{main}</span>
      </span>
    </span>
  );
}

// Maglia della squadra: colori scelti, logo dello sponsor principale sul petto,
// sponsor tecnico sulla fascia, bordini con i colori della nazione di affiliazione.
'use client';
import { useId } from 'react';
import { SponsorIcon } from './SponsorLogo';

const J = 'M455 150 Q520 196 585 150 L680 168 Q745 190 790 250 L835 345 L750 388 L702 330 Q688 460 690 600 Q694 700 698 790 Q520 822 342 790 Q346 700 350 600 Q352 460 338 330 L290 388 L205 345 L250 250 Q295 190 360 168 Z';
const CUFFS = {
  IT: ['#009246', '#ffffff', '#ce2b37'], FR: ['#0055a4', '#ffffff', '#ef4135'], BE: ['#141414', '#fdda24', '#ef3340'],
  ES: ['#aa151b', '#f1bf00', '#aa151b'], CH: ['#d52b1e', '#ffffff', '#d52b1e'], XX: ['#0e7490', '#99f6e4', '#0e7490'],
};
const isLight = (hex) => {
  const n = parseInt(String(hex || '#000000').replace('#', ''), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
};

export default function JerseyArt({ primary = '#1343a7', secondary = '#ffffff', sponsor = '', label = '', tech = '', country = 'IT', width = 260 }) {
  const text = label || sponsor;
  const id = 'j' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const ink = isLight(primary) ? '#141414' : '#ffffff';
  const onSec = isLight(secondary) ? '#141414' : '#ffffff';
  const words = text.split(' ');
  const big = (words.length > 1 ? words.slice(1).join(' ') : text).toUpperCase();
  const small = words.length > 1 ? words[0].toUpperCase() : '';
  const [c1, c2, c3] = CUFFS[country] || CUFFS.XX;
  return (
    <svg viewBox="180 130 680 720" width={width} style={{ maxWidth: '100%', height: 'auto' }} role="img" aria-label={`Maglia ${text}`}>
      <defs>
        <clipPath id={id}><path d={J} /></clipPath>
        <linearGradient id={`${id}s`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.28" /><stop offset="0.25" stopColor="#000" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.12" /><stop offset="0.75" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.3" />
        </linearGradient>
      </defs>
      <path d={J} fill="#000" opacity="0.15" transform="translate(10 16)" />
      <g clipPath={`url(#${id})`}>
        <rect x="180" y="130" width="680" height="720" fill={primary} />
        {/* fascia diagonale con il colore secondario */}
        <path d="M180 870 C 360 810, 520 670, 640 530 C 700 460, 780 410, 860 395 L860 900 L180 900 Z" fill={secondary} />
        <path d="M180 822 C 360 762, 510 630, 630 490 C 690 422, 770 372, 860 356 L860 378 C 775 394, 700 440, 642 508 C 522 650, 365 788, 180 848 Z" fill={ink} opacity="0.35" />
        {/* maniche */}
        <path d="M250 250 Q270 222 300 200 L360 290 L290 388 L205 345 Z" fill={secondary} />
        <path d="M790 250 Q770 222 740 200 L680 290 L750 388 L835 345 Z" fill={secondary} />
        <g strokeWidth="8">
          {[c1, c2, c3].map((c, i) => <line key={`l${i}`} x1={216 + i * 5} y1={327 - i * 9} x2={298 + i * 5} y2={369 - i * 9} stroke={c} />)}
          {[c1, c2, c3].map((c, i) => <line key={`r${i}`} x1={824 - i * 5} y1={327 - i * 9} x2={742 - i * 5} y2={369 - i * 9} stroke={c} />)}
        </g>
        {/* colletto con i colori della nazione */}
        <path d="M455 150 Q520 196 585 150 L590 164 Q520 214 450 164 Z" fill={c1} />
        <path d="M462 168 Q520 210 578 168" stroke={c2} strokeWidth="5" fill="none" />
        <line x1="520" y1="192" x2="520" y2="800" stroke={ink} strokeOpacity="0.25" strokeWidth="2.5" />
        <rect x="180" y="130" width="680" height="720" fill={`url(#${id}s)`} />
      </g>
      <path d={J} fill="none" stroke="#141414" strokeOpacity="0.5" strokeWidth="3" />
      {/* sponsor principale */}
      {sponsor && (
        <g>
          <g transform="translate(482 238) scale(1.9)"><SponsorIcon brand={sponsor} size={40} color={ink} /></g>
          {small && <text x="520" y="352" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="700" fontSize="22" letterSpacing="5" fill={ink}>{small}</text>}
          <text x="520" y="398" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontSize={big.length > 12 ? 34 : big.length > 8 ? 42 : 52} fill={ink}>{big}</text>
        </g>
      )}
      {/* sponsor tecnico sulla fascia */}
      {tech && <text transform="translate(625 700) rotate(-38)" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontStyle="italic" fontSize={tech.length > 9 ? 21 : tech.length > 6 ? 26 : 30} letterSpacing={tech.length > 9 ? 3 : 6} fill={onSec}>{tech.toUpperCase()}</text>}
    </svg>
  );
}

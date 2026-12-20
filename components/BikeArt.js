// Illustrazione della bici della squadra: forma diversa per specialità, colori della squadra,
// nome dello sponsor tecnico scritto sul tubo obliquo (solo testo, nessun logo dei marchi).
const SPOKES = (cx, cy, r, n) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i * Math.PI) / (n / 2);
    return <line key={i} x1={cx} y1={cy} x2={cx + r * Math.cos(a)} y2={cy + r * Math.sin(a)} />;
  });

function Wheel({ cx, cy, kind, accent }) {
  // kind: 'basso' (salita), 'alto' (volata), 'medio' (classiche), 'lenticolare' (crono posteriore)
  const tire = kind === 'medio' ? 20 : 15;
  const rimW = kind === 'alto' ? 46 : kind === 'medio' ? 30 : 12;
  return (
    <g>
      <circle cx={cx} cy={cy} r={160} fill="none" stroke="#141414" strokeWidth={tire} />
      {kind === 'lenticolare' ? (
        <>
          <circle cx={cx} cy={cy} r={150} fill="#1f1f1f" />
          <circle cx={cx} cy={cy} r={150} fill="none" stroke={accent} strokeWidth={3} opacity={0.8} />
          <circle cx={cx} cy={cy} r={95} fill="none" stroke="#3a3a3a" strokeWidth={2} />
        </>
      ) : (
        <>
          <circle cx={cx} cy={cy} r={152 - rimW / 2} fill="none" stroke="#222" strokeWidth={rimW} />
          <circle cx={cx} cy={cy} r={152 - rimW + 2} fill="none" stroke={accent} strokeWidth={2.5} opacity={0.85} />
          <g stroke="#9a9a9a" strokeWidth={1.6}>{SPOKES(cx, cy, 152 - rimW, kind === 'basso' ? 24 : 16)}</g>
        </>
      )}
      <circle cx={cx} cy={cy} r={14} fill="#2a2a2a" stroke="#9a9a9a" strokeWidth={3} />
    </g>
  );
}

export default function BikeArt({ specialty = 'salita', primary = '#1343a7', secondary = '#ffffff', brand = '', width = 360 }) {
  const crono = specialty === 'crono';
  const aero = specialty === 'volata' || crono;
  const tube = aero ? 1.35 : 1; // tubi più spessi per le bici aero
  const front = specialty === 'volata' ? 'alto' : specialty === 'classiche' ? 'medio' : crono ? 'alto' : 'basso';
  const rear = crono ? 'lenticolare' : front;
  const light = (hex) => {
    const n = parseInt(hex.replace('#', ''), 16);
    return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
  };
  const textColor = light(primary) ? '#141414' : '#ffffff';
  return (
    <svg viewBox="1030 470 800 570" width={width} style={{ maxWidth: '100%', height: 'auto' }} role="img" aria-label={`Bici ${brand} da ${specialty}`}>
      <ellipse cx="1430" cy="1022" rx="380" ry="14" fill="#000" opacity="0.18" />
      <Wheel cx={1210} cy={855} kind={rear} accent={secondary} />
      <Wheel cx={1650} cy={855} kind={front} accent={secondary} />
      {/* trasmissione */}
      <line x1="1210" y1="855" x2="1405" y2="870" stroke="#6b6b6b" strokeWidth="5" />
      <circle cx="1405" cy="870" r="52" fill="none" stroke="#8a8a8a" strokeWidth="7" />
      {/* telaio */}
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <line x1="1405" y1="870" x2="1210" y2="855" stroke={secondary} strokeWidth={14 * tube} />
        <line x1="1352" y1="598" x2="1210" y2="855" stroke={secondary} strokeWidth={12 * tube} />
        <line x1="1405" y1="870" x2="1350" y2={crono ? 600 : 590} stroke={primary} strokeWidth={22 * tube} />
        <line x1="1352" y1={crono ? 612 : 600} x2="1592" y2={crono ? 640 : 622} stroke={primary} strokeWidth={20 * tube} />
        <line x1="1405" y1="870" x2="1606" y2="700" stroke={primary} strokeWidth={30 * tube} />
        <line x1="1590" y1={crono ? 628 : 610} x2="1610" y2="705" stroke={primary} strokeWidth={28 * tube} />
        <path d="M1608 700 Q1640 780 1650 855" stroke={secondary} strokeWidth={16 * tube} />
      </g>
      {/* bordo del telaio per staccarlo dallo sfondo */}
      <g strokeLinecap="round" fill="none" stroke="#141414" strokeWidth="2" opacity="0.35">
        <line x1="1405" y1="870" x2="1606" y2="700" />
      </g>
      {/* reggisella e sella */}
      <line x1="1350" y1="592" x2={crono ? 1352 : 1338} y2={crono ? 548 : 535} stroke="#1f1f1f" strokeWidth="12" strokeLinecap="round" />
      <path d={crono ? 'M1300 542 Q1352 530 1405 542 L1402 552 Q1350 548 1304 556 Z' : 'M1278 528 Q1330 515 1395 526 L1392 536 Q1330 532 1282 540 Z'} fill="#141414" />
      {/* manubrio */}
      {crono ? (
        <g stroke="#141414" strokeLinecap="round" fill="none">
          <line x1="1592" y1="626" x2="1640" y2="620" strokeWidth="12" />
          <line x1="1630" y1="612" x2="1745" y2="600" strokeWidth="9" />
          <line x1="1640" y1="620" x2="1652" y2="660" strokeWidth="9" />
        </g>
      ) : (
        <g stroke="#141414" strokeLinecap="round" fill="none">
          <line x1="1592" y1="606" x2="1640" y2="598" strokeWidth="12" />
          <path d="M1640 598 Q1688 596 1690 625 Q1694 668 1662 676" strokeWidth="11" />
        </g>
      )}
      {/* pedivella */}
      <line x1="1405" y1="870" x2="1442" y2="948" stroke="#1f1f1f" strokeWidth="10" strokeLinecap="round" />
      <rect x="1428" y="944" width="34" height="9" rx="3" fill="#141414" />
      {/* nome dello sponsor tecnico */}
      {brand && (
        <text transform="translate(1508 782) rotate(-40.2)" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontStyle="italic"
          fontSize={brand.length > 9 ? 22 : 26} fill={textColor} letterSpacing="3">{brand.toUpperCase()}</text>
      )}
    </svg>
  );
}

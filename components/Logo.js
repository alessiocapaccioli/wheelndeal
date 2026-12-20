// Logo Wheel ’n’ Deal: ruota con i tre archi rosa, giallo e rosso (le maglie dei Grandi Giri)
// e la fascia iridata del campione del mondo.
export const BRAND = {
  navy: '#0f1b3d', rosa: '#ee4c97', giallo: '#f7c600', rosso: '#d81f2a',
  iride: ['#0b5cad', '#d81f2a', '#141414', '#f7c600', '#13924a'],
};

export function LogoMark({ size = 48, title = 'Wheel ’n’ Deal' }) {
  const b = BRAND;
  const spokes = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8;
    return <line key={i} x1={100} y1={100} x2={100 + 58 * Math.cos(a)} y2={100 + 58 * Math.sin(a)} />;
  });
  const arc = (r, a0, a1) => {
    const p = (a) => [100 + r * Math.cos((a * Math.PI) / 180), 100 + r * Math.sin((a * Math.PI) / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={title} style={{ flex: 'none' }}>
      {/* archi delle tre maglie */}
      <g fill="none" strokeWidth="14" strokeLinecap="round">
        <path d={arc(88, 150, 250)} stroke={b.rosa} />
        <path d={arc(88, 262, 352)} stroke={b.giallo} />
        <path d={arc(88, 4, 92)} stroke={b.rosso} />
      </g>
      {/* ruota */}
      <circle cx="100" cy="100" r="68" fill="#fff" stroke={b.navy} strokeWidth="9" />
      <circle cx="100" cy="100" r="60" fill="none" stroke={b.navy} strokeWidth="2.5" opacity="0.5" />
      <g stroke={b.navy} strokeWidth="1.8" opacity="0.75">{spokes}</g>
      {/* fascia iridata */}
      <g>
        {b.iride.map((c, i) => <rect key={c + i} x="30" y={88 + i * 5} width="140" height="5" fill={c} />)}
      </g>
      <circle cx="100" cy="100" r="11" fill={b.navy} />
      <circle cx="100" cy="100" r="4.5" fill="#fff" />
    </svg>
  );
}

export function IrideStripe({ height = 5 }) {
  return (
    <div aria-hidden="true" style={{ display: 'flex', height }}>
      {BRAND.iride.map((c, i) => <div key={i} style={{ flex: 1, background: c }} />)}
    </div>
  );
}

/** Logo completo per la pagina di accesso. */
export default function Logo({ size = 150 }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <LogoMark size={size} />
      <div style={{ fontWeight: 900, fontSize: size * 0.3, color: BRAND.navy, letterSpacing: -0.5, lineHeight: 1.05, marginTop: 6 }}>
        Wheel <span style={{ color: BRAND.rosso }}>’n’</span> Deal
      </div>
      <div style={{ display: 'inline-block', marginTop: 8, padding: '5px 14px', borderRadius: 999, background: BRAND.navy, color: '#fff', fontWeight: 700, fontSize: Math.max(11, size * 0.085), letterSpacing: 1.6, textTransform: 'uppercase' }}>
        The cycling team manager game
      </div>
    </div>
  );
}

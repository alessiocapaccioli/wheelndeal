// Elenco corridori in CSV, con le stesse colonne lette dall'importazione.
const itDate = (d) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '');

export function ridersCsv(riders) {
  const rows = [['Nome corridore', 'Squadra reale', 'Nazionalità', 'Data di nascita', 'Quotazione', 'Prima stagione da pro']];
  for (const r of [...riders].sort((a, b) => (Number(b.fc_price) || 0) - (Number(a.fc_price) || 0) || a.name.localeCompare(b.name))) {
    rows.push([r.name, r.pro_team || '', r.nationality || '', itDate(r.birth_date), r.fc_price ?? '', r.first_pro_season ?? '']);
  }
  return rows;
}

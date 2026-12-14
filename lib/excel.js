'use client';
import { supabase } from './supabase';

export const norm = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

function parseCsv(text) {
  const first = text.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQ = false;
      else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

// Legge un file .xlsx o .csv e restituisce { headers, rows } con le righe come array.
export async function readTable(file) {
  let data;
  if (/\.csv$/i.test(file.name)) {
    data = parseCsv(await file.text());
  } else {
    const { readSheet } = await import('read-excel-file/universal-single-thread');
    data = await readSheet(await file.arrayBuffer());
  }
  // la riga di intestazione è la prima con almeno 2 celle di testo
  const hi = data.findIndex((r) => r.filter((c) => typeof c === 'string' && c.trim()).length >= 2);
  const headers = (data[hi] || []).map((h) => String(h ?? '').trim());
  const rows = data.slice(hi + 1).filter((r) => r.some((c) => c !== null && String(c).trim() !== ''));
  return { headers, rows };
}

// Trova la colonna giusta tra le intestazioni, provando più nomi possibili.
export function findCol(headers, candidates) {
  const h = headers.map(norm);
  for (const c of candidates) {
    const i = h.findIndex((x) => x === norm(c));
    if (i >= 0) return i;
  }
  for (const c of candidates) {
    const i = h.findIndex((x) => x.includes(norm(c)));
    if (i >= 0) return i;
  }
  return -1;
}

export function toDateString(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  if (/^\d{5}$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  return null;
}

export function toNumber(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  const n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export const yes = (v) => ['si', 'sì', 'yes', 'y', 'x', '1', 'true', 'vero'].includes(norm(v)) || v === true;

// Scarica tutte le righe di una tabella superando il limite di 1000 righe per richiesta.
export async function fetchAll(table, select = '*', build = (x) => x) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(supabase.from(table).select(select)).range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

export function downloadCsv(filename, rows) {
  const csv = '﻿' + rows.map((r) => r.map((c) => {
    const s = String(c ?? '');
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = filename;
  a.click();
}

import Papa from 'papaparse';
import { normalizeEmail } from './codes';

export type PurchaseRow = { email: string; name: string | null; order_id: string | null; purchased_at: string | null };
export type CsvResult = { rows: PurchaseRow[]; skipped: { line: number; reason: string }[]; headers: string[] };

// Selar's export columns aren't documented, so match headers loosely (case-insensitive, any of these words).
const FIELD_PATTERNS: Record<'email' | 'name' | 'order' | 'date', RegExp[]> = {
  email: [/^e-?mail/, /email/],
  name: [/^(customer|buyer|full)?\s*name$/, /name/],
  order: [/^order\s*(id|no|number|ref)/, /^(order|reference|transaction)/, /order/],
  date: [/^(purchase|order|sale)?\s*date/, /date/, /created/, /time/],
};

function pickHeader(headers: string[], key: keyof typeof FIELD_PATTERNS): string | null {
  for (const re of FIELD_PATTERNS[key]) {
    const hit = headers.find(h => re.test(h.trim().toLowerCase()));
    if (hit) return hit;
  }
  return null;
}

function parseDate(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Parse a Selar sales export. Rows without a valid email are skipped (and reported); duplicate emails keep the first row. */
export function parseSelarCsv(text: string): CsvResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ''), { header: true, skipEmptyLines: 'greedy' });
  const headers = parsed.meta.fields ?? [];
  const emailH = pickHeader(headers, 'email');
  if (!emailH) return { rows: [], skipped: [{ line: 1, reason: 'No email column found' }], headers };
  const nameH = pickHeader(headers.filter(h => h !== emailH), 'name');
  const orderH = pickHeader(headers.filter(h => h !== emailH && h !== nameH), 'order');
  const dateH = pickHeader(headers.filter(h => h !== emailH && h !== nameH && h !== orderH), 'date');

  const rows: PurchaseRow[] = [];
  const skipped: CsvResult['skipped'] = [];
  const seen = new Set<string>();
  parsed.data.forEach((rec, i) => {
    const line = i + 2; // header is line 1
    const email = normalizeEmail(rec[emailH]);
    if (!email) return void skipped.push({ line, reason: 'Missing or invalid email' });
    if (seen.has(email)) return void skipped.push({ line, reason: 'Duplicate email in file' });
    seen.add(email);
    rows.push({
      email,
      name: nameH ? rec[nameH]?.trim().slice(0, 120) || null : null,
      order_id: orderH ? rec[orderH]?.trim().slice(0, 120) || null : null,
      purchased_at: dateH ? parseDate(rec[dateH]?.trim() ?? '') : null,
    });
  });
  return { rows, skipped, headers };
}

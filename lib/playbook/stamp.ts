import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { ParseSpeeds, PDFDocument, rgb } from 'pdf-lib';

/** "ada.obi@gmail.com" → "a***@g***.com": enough for the owner to recognise, not enough to harvest. */
export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.trim().toLowerCase().split('@');
  if (!local || !domain) return '***';
  const dot = domain.lastIndexOf('.');
  const host = dot > 0 ? domain.slice(0, dot) : domain;
  const tld = dot > 0 ? domain.slice(dot) : '';
  return `${local[0]}***@${host[0] ?? ''}***${tld}`;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The line printed on every page: "Licensed to <name> · <masked email> · Order <id>". */
export function stampLine(o: { name?: string | null; email?: string | null; orderId?: string | null }): string {
  const parts = [`Licensed to ${clip((o.name ?? '').replace(/\s+/g, ' ').trim() || 'the buyer', 40)}`];
  if (o.email) parts.push(maskEmail(o.email));
  if (o.orderId) parts.push(`Order ${clip(o.orderId.trim(), 30)}`);
  return parts.join(' · ');
}

/** Short fingerprint of one buyer's copy. Keyed, so it can't be forged; recorded in pb_download_log. */
export function copyId(secret: string, p: { userId: string; orderId?: string | null; version: string }): string {
  return createHmac('sha256', secret).update(`${p.userId}|${p.orderId ?? ''}|${p.version}`).digest('hex').slice(0, 10).toUpperCase();
}

let fontBytes: Buffer | null = null;
const font = () => (fontBytes ??= readFileSync(path.join(process.cwd(), 'lib', 'fonts', 'NotoSans-Regular.ttf')));

/**
 * Prints the licence line and copy id at the foot of every page except the cover, leaving the form fields
 * untouched. Noto Sans (not a built-in PDF font) so names with ọ, ẹ, ṣ, ü or ũ come out correctly.
 * The master's own footer sits at y≈19 and spans x 40–538, so the stamp goes below it at y=7.
 */
export async function stampPdf(master: Uint8Array, o: { line: string; copyId: string; version: string }): Promise<Uint8Array> {
  const doc = await PDFDocument.load(master, { updateMetadata: false, parseSpeed: ParseSpeeds.Fastest }); // default yields to the event loop every 100 objects
  doc.registerFontkit(fontkit);
  const f = await doc.embedFont(font(), { subset: true });
  const text = `${o.line} · Copy ${o.copyId}`;
  const size = 6.5;
  const w = f.widthOfTextAtSize(text, size);
  doc.getPages().forEach((page, i) => {
    if (i === 0) return;
    page.drawText(text, { x: Math.max(8, (page.getWidth() - w) / 2), y: 7, size, font: f, color: rgb(0.45, 0.45, 0.45) });
  });
  doc.setSubject(`Personal copy ${o.copyId} (master ${o.version})`);
  return doc.save();
}

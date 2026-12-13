import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import fontkit from '@pdf-lib/fontkit';
import { decodePDFRawStream, degrees, ParseSpeeds, PDFArray, PDFDocument, PDFPage, PDFRawStream, rgb, type RGB } from 'pdf-lib';

/**
 * Personal copies of The 2027 Life Playbook. Each buyer's copy carries:
 *   - a visible line on every page: "Licensed to <name> · <masked email> · Order <id> · Personal use only"
 *   - the same details in the PDF's properties (title, subject, keywords)
 *   - a hidden fingerprint (OLB-XXXXXXXXXXXX) on every page, so a leaked copy traces back to one order
 * Fillable fields, links, bookmarks and tabs are untouched. (Design merged from the "playbook-personal-copies"
 * package: dark-page colouring, hidden fingerprint, metadata and file naming.)
 */

export type Buyer = { name: string; email: string; orderId?: string | null };

/** "ada.obi@gmail.com" → "ada***@gmail.com" (first 3 letters, or 1 if the name is short). */
export function maskEmail(email: string): string {
  const [user = '', domain = ''] = email.trim().split('@');
  if (!user || !domain) return '***';
  const keep = user.length <= 3 ? 1 : 3;
  return `${user.slice(0, keep).toLowerCase()}***@${domain.toLowerCase()}`;
}

/** "Chidinma Okafor" → "Chidinma O." */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] ?? '';
  return `${parts[0]} ${[...parts[parts.length - 1]][0].toUpperCase()}.`;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** The visible footer line. */
export function stampLine(o: { name?: string | null; email?: string | null; orderId?: string | null }): string {
  const parts = [`Licensed to ${clip((o.name ?? '').replace(/\s+/g, ' ').trim() || 'the buyer', 40)}`];
  if (o.email) parts.push(maskEmail(o.email));
  if (o.orderId?.trim()) parts.push(`Order ${clip(o.orderId.trim(), 30)}`);
  parts.push('Personal use only');
  return parts.join(' · ');
}

/**
 * The hidden fingerprint, e.g. "OLB-3F9A1C07B2D4". Keyed (HMAC), so it can't be forged or guessed from the buyer's
 * email and order alone. Depends on the buyer + order only, so web downloads and hand-stamped copies agree.
 */
export function fingerprint(secret: string, b: { email: string; orderId?: string | null }): string {
  const h = createHmac('sha256', secret).update(`${b.email.toLowerCase().trim()}|${(b.orderId ?? '').trim()}`).digest('hex');
  return `OLB-${h.slice(0, 12).toUpperCase()}`;
}

/** Download name, e.g. "The-2027-Life-Playbook-by-Olabode-Ogunfuye-for-Chidinma-O.pdf". */
export function personalFileName(name: string): string {
  const who = shortName(name).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/\s+/g, '-');
  return `The-2027-Life-Playbook-by-Olabode-Ogunfuye${who ? `-for-${who}` : ''}.pdf`;
}

// ---------------------------------------------------------------------------------------------------------------
// Page backgrounds. The cover is navy and each section divider is a full-page colour (terracotta, saffron, ...), so
// a single grey stamp is unreadable there. Read each page's background fill and pick the most legible text colour,
// instead of hard-coding page numbers that go stale when the master changes.
// ---------------------------------------------------------------------------------------------------------------

const FOOTER_Y = 8.5; // below the master's own footer (baseline y≈19)
const FONT_SIZE = 6.5;
const INK = rgb(0.43, 0.4, 0.35); // the Playbook's muted text colour, for normal pages
const LIGHT = rgb(0.9, 0.9, 0.92);
const NAVY = rgb(0.118, 0.165, 0.227); // the Playbook's ink #1E2A3A

const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (c: { red: number; green: number; blue: number }) => 0.2126 * lin(c.red) + 0.7152 * lin(c.green) + 0.0722 * lin(c.blue);
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Stamp colour for a page background: the muted ink if it reads well, otherwise whichever of light/navy reads best. */
export function stampColourFor(bg: [number, number, number] | null): RGB {
  if (!bg) return INK;
  const L = luminance({ red: bg[0], green: bg[1], blue: bg[2] });
  if (contrast(L, luminance({ red: INK.red, green: INK.green, blue: INK.blue })) >= 4.5) return INK;
  return contrast(L, luminance({ red: LIGHT.red, green: LIGHT.green, blue: LIGHT.blue })) >= contrast(L, luminance({ red: NAVY.red, green: NAVY.green, blue: NAVY.blue })) ? LIGHT : NAVY;
}

// e.g. '.117647 .164706 .227451 rg\nn 0 0 595.2756 841.8898 re f*' (an optional path operator may sit between)
const FULL_PAGE_FILL = /([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+rg\s+(?:[a-zA-Z*]{1,3}\s+){0,2}0\s+0\s+59\d(?:\.\d+)?\s+8[34]\d(?:\.\d+)?\s+re/;

/** The RGB (0–1) of a page's full-page background rectangle, or null if it has none (plain white/transparent). */
export function pageBackground(doc: PDFDocument, page: PDFPage): [number, number, number] | null {
  try {
    const contents = page.node.Contents();
    const refs = contents instanceof PDFArray ? contents.asArray() : contents ? [contents] : [];
    const first = refs.map(r => doc.context.lookup(r)).find((s): s is PDFRawStream => s instanceof PDFRawStream);
    if (!first) return null;
    const head = Buffer.from(decodePDFRawStream(first).decode().subarray(0, 600)).toString('latin1');
    const m = FULL_PAGE_FILL.exec(head);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  } catch {
    return null;
  }
}

let fontBytes: Buffer | null = null;
const font = () => (fontBytes ??= readFileSync(path.join(process.cwd(), 'lib', 'fonts', 'FiraSans-Medium.ttf')));

/**
 * Stamps every page (the cover included, in light text). Fira Sans Medium matches the Playbook's own type and covers
 * Yoruba/Igbo/Hausa names (ọ, ẹ, ṣ, ń, ũ ...). The `secret` keys the fingerprint.
 */
export async function stampPlaybook(master: Uint8Array | ArrayBuffer, buyer: Buyer, o: { secret: string; version?: string }): Promise<{ pdf: Uint8Array; fingerprint: string }> {
  const doc = await PDFDocument.load(master, { updateMetadata: false, parseSpeed: ParseSpeeds.Fastest }); // default yields every 100 objects
  doc.registerFontkit(fontkit);
  const f = await doc.embedFont(font(), { subset: true });

  const fp = fingerprint(o.secret, buyer);
  const line = stampLine(buyer);
  const width = f.widthOfTextAtSize(line, FONT_SIZE);

  for (const page of doc.getPages()) {
    const w = page.getWidth();
    page.drawText(line, { x: Math.max(6, (w - width) / 2), y: FOOTER_Y, size: FONT_SIZE, font: f, color: stampColourFor(pageBackground(doc, page)) });
    // Invisible and rotated, so it doesn't read as ordinary text, but a text search for "OLB-" finds it on every page.
    page.drawText(fp, { x: w - 6, y: 60, size: 2, font: f, color: rgb(1, 1, 1), opacity: 0, rotate: degrees(90) });
  }

  const masked = maskEmail(buyer.email);
  doc.setTitle(`The 2027 Life Playbook by Olabode Ogunfuye: licensed to ${shortName(buyer.name) || 'the buyer'}`);
  doc.setAuthor('Olabode Ogunfuye');
  doc.setSubject(`Licensed to ${buyer.name.trim()} (${masked})${buyer.orderId ? `, order ${buyer.orderId}` : ''}. Personal use only.${o.version ? ` Master ${o.version}.` : ''}`);
  doc.setKeywords(['2027 Life Playbook', 'olabode.africa/2027', fp]);
  doc.setProducer('olabode.africa');
  doc.setCreator('olabode.africa/2027');
  doc.setModificationDate(new Date());
  return { pdf: await doc.save({ updateFieldAppearances: false }), fingerprint: fp };
}

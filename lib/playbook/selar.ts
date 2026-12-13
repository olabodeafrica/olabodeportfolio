import { normalizeEmail } from './codes';

export type SelarSale = {
  email: string;
  name: string | null;
  orderId: string | null;
  product: string | null;
  amount: number | null;
  currency: string | null;
  purchasedAt: string | null;
};

type Flat = Record<string, string | number>;

/** Selar's payload fields are not publicly documented, so read it defensively: flatten to dotted paths. */
function flatten(value: unknown, prefix = '', out: Flat = {}, depth = 0): Flat {
  if (depth > 4 || value == null) return out;
  if (Array.isArray(value)) value.slice(0, 5).forEach((v, i) => flatten(v, `${prefix}${prefix ? '.' : ''}${i}`, out, depth + 1));
  else if (typeof value === 'object') for (const [k, v] of Object.entries(value)) flatten(v, `${prefix}${prefix ? '.' : ''}${k.toLowerCase()}`, out, depth + 1);
  else if (typeof value === 'string' || typeof value === 'number') out[prefix] = value;
  return out;
}

const SELLER = /(^|\.)(seller|store|merchant|vendor|owner)(\.|_|$)/;

/** First candidate that matches a path (exactly, or as its tail), preferring the shortest path. Seller fields are skipped. */
function pick(flat: Flat, candidates: string[], opts: { exact?: boolean } = {}): string | number | null {
  const paths = Object.keys(flat).filter(p => !SELLER.test(p));
  for (const c of candidates) {
    const hits = paths.filter(p => p === c || (!opts.exact && p.endsWith(`.${c}`)) || p === `data.${c}`).sort((a, b) => a.length - b.length);
    for (const h of hits) {
      const v = flat[h];
      if (typeof v === 'number' || String(v).trim()) return v;
    }
  }
  return null;
}

const text = (v: string | number | null, max = 160) => (v == null ? null : String(v).trim().slice(0, max) || null);

/** A bare `id` is the order's only if it is not the webhook event's own id (evt_…); fall back to data.id. */
const bareId = (flat: Flat, paths: string[]): string | number | null => {
  for (const p of paths) {
    const v = flat[p];
    if (v != null && String(v).trim() && !(typeof v === 'string' && /^evt_/i.test(v))) return v;
  }
  return null;
};

/** The event type a sender reports, e.g. "order.completed", "order.refunded", "checkout.abandoned". Null if none. */
export function eventType(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  for (const k of ['event', 'type', 'event_type', 'event_name', 'topic']) if (typeof b[k] === 'string' && b[k]) return (b[k] as string).toLowerCase();
  return null;
}

/** Only a completed order creates a purchase. No event field at all (Zapier, CSV-like senders) counts as a sale. */
export const isSaleEvent = (type: string | null) => !type || /complet|paid|success|new[_.\s-]?sale|order[._-]?created/.test(type);

/** Selar's "Send test" marks its event with test: true. */
export function isTestEvent(body: unknown): boolean {
  if (!body || typeof body !== 'object') return false;
  const t = (body as Record<string, unknown>).test;
  return t === true || t === 'true' || t === 1 || t === '1';
}

/** Accepts JSON or form-encoded bodies, as sent by Selar's webhook or by Zapier. Returns null without a valid buyer email. */
export function parseSale(body: unknown): SelarSale | null {
  const flat = flatten(body);
  const email = normalizeEmail(pick(flat, ['customer_email', 'buyer_email', 'customer.email', 'buyer.email', 'email']));
  if (!email) return null;

  const first = text(pick(flat, ['first_name', 'firstname']), 60);
  const last = text(pick(flat, ['last_name', 'lastname']), 60);
  const name =
    text(pick(flat, ['customer_name', 'buyer_name', 'customer.name', 'buyer.name', 'full_name', 'fullname'])) ??
    text(pick(flat, ['name'], { exact: true }), 120) ??
    ([first, last].filter(Boolean).join(' ') || null);

  const rawAmount = pick(flat, ['amount_paid', 'total_amount', 'amount', 'total', 'price']);
  const amount = rawAmount == null ? null : Number(String(rawAmount).replace(/[^0-9.\-]/g, ''));
  const date = text(pick(flat, ['purchased_at', 'paid_at', 'order_date', 'created_at', 'date', 'timestamp']), 40);
  const when = date ? new Date(/^\d{10}$/.test(date) ? Number(date) * 1000 : date) : null;

  return {
    email,
    name,
    orderId: text(pick(flat, ['order_id', 'orderid', 'order_reference', 'order_ref', 'order.id', 'order.reference', 'transaction_reference', 'transaction_id', 'txn_id', 'reference']) ?? bareId(flat, ['id', 'data.id', 'payload.id']), 120),
    product: text(pick(flat, ['product_name', 'product_title', 'product.name', 'product.title', 'item_name', 'items.0.name', 'product', 'item', 'title'])),
    amount: amount != null && Number.isFinite(amount) ? amount : null,
    currency: text(pick(flat, ['currency', 'currency_code']), 3)?.toUpperCase() ?? null,
    purchasedAt: when && !Number.isNaN(when.getTime()) ? when.toISOString() : null,
  };
}

/** Only count sales of this product. A payload with no product field is accepted (Zapier maps only what you give it). */
export function isPlaybookSale(product: string | null, filter = process.env.PLAYBOOK_PRODUCT_MATCH || '2027 life playbook'): boolean {
  if (!product) return true;
  const p = product.toLowerCase();
  return filter.split(',').map(s => s.trim().toLowerCase()).filter(Boolean).some(f => p.includes(f));
}

/** Parse a JSON or application/x-www-form-urlencoded request body. */
export function parseBody(raw: string, contentType: string | null): unknown {
  if (contentType?.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(raw));
  return JSON.parse(raw);
}

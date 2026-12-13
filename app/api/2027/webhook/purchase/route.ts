import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { pbAdminClient, pbConfigured } from '@/lib/playbook/db';
import { describeSale, logSync, recordSale } from '@/lib/playbook/sales';
import { isPlaybookSale, parseBody, parseSale } from '@/lib/playbook/selar';
import { verifyWebhook } from '@/lib/playbook/webhook';

// Records a sale the moment Selar (webhook set up in the Selar dashboard) or Zapier reports it, then emails the
// buyer a one-tap activation link. Authenticate with ONE of:
//   ?secret=<PLAYBOOK_WEBHOOK_SECRET>                  (for senders that only take a URL, such as Selar's webhook box)
//   Authorization: Bearer <PLAYBOOK_WEBHOOK_SECRET>    (Zapier "Webhooks by Zapier")
//   x-playbook-signature: HMAC-SHA256 of the raw body
// Body: JSON or form-encoded. Only { email } is required; name, order id, product, amount and date are used if present.
export const runtime = 'nodejs';

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function POST(request: Request) {
  const secret = process.env.PLAYBOOK_WEBHOOK_SECRET;
  if (!secret || !pbConfigured()) return NextResponse.json({ error: 'Not configured' }, { status: 503 });

  const raw = await request.text();
  if (raw.length > 20_000) return NextResponse.json({ error: 'Too large' }, { status: 413 });
  const qs = new URL(request.url).searchParams.get('secret');
  if (!(qs && safeEqual(qs, secret)) && !verifyWebhook(raw, request.headers, secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = pbAdminClient();
  let body: unknown;
  try { body = parseBody(raw, request.headers.get('content-type')); } catch {
    await logSync(db, 'webhook', 'failed', 'Body was not valid JSON or form data');
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const sale = parseSale(body);
  if (!sale) {
    await logSync(db, 'webhook', 'failed', 'No valid buyer email in the payload');
    return NextResponse.json({ error: 'Valid email required' }, { status: 400 });
  }
  if (!isPlaybookSale(sale.product)) {
    await logSync(db, 'webhook', 'ignored', `Other product: ${sale.product}`);
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const r = await recordSale(db, sale);
    await logSync(db, 'webhook', 'ok', `${r.created ? 'New sale' : 'Repeat notice'}: ${describeSale(sale)}${r.created ? (r.emailed ? ' · activation email sent' : ` · email NOT sent (${r.emailError})`) : ''}`);
    return NextResponse.json({ ok: true, created: r.created, emailed: r.emailed });
  } catch (err) {
    console.error('[playbook] webhook save failed', err instanceof Error ? err.message : err);
    await logSync(db, 'webhook', 'failed', `Could not save ${describeSale(sale)}`);
    return NextResponse.json({ error: 'Could not save' }, { status: 500 });
  }
}

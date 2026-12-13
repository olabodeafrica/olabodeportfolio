import { NextResponse } from 'next/server';
import { pbAdminClient, pbConfigured } from '@/lib/playbook/db';
import { describeSale, logSync, recordSale } from '@/lib/playbook/sales';
import { eventType, isPlaybookSale, isSaleEvent, isTestEvent, parseBody, parseSale } from '@/lib/playbook/selar';
import { authenticateDelivery } from '@/lib/playbook/webhook';
import { allow, HOUR } from '@/lib/playbook/rate-limit';

// Records a sale the moment Selar (webhook set up in the Selar dashboard) or Zapier reports it, then emails the
// buyer a one-tap activation link. Authenticate with ONE of:
//   ?secret=<PLAYBOOK_WEBHOOK_SECRET>                  (a URL-only sender)
//   Authorization: Bearer <PLAYBOOK_WEBHOOK_SECRET>    (Zapier "Webhooks by Zapier")
//   a signature header made with the secret            (Selar's signed webhooks: set SELAR_WEBHOOK_SECRET to its "whsec_…")
// Secrets are read from PLAYBOOK_WEBHOOK_SECRET and SELAR_WEBHOOK_SECRET; either one authenticates.
// Body: JSON or form-encoded. Only { email } is required; name, order id, product, amount and date are used if present.
export const runtime = 'nodejs';

export async function POST(request: Request) {
  const secrets = [process.env.PLAYBOOK_WEBHOOK_SECRET, process.env.SELAR_WEBHOOK_SECRET].filter((s): s is string => !!s);
  if (!secrets.length || !pbConfigured()) return NextResponse.json({ error: 'Not configured' }, { status: 503 });

  const raw = await request.text();
  if (raw.length > 20_000) return NextResponse.json({ error: 'Too large' }, { status: 413 });
  const db = pbAdminClient();
  const auth = authenticateDelivery(raw, request.headers, new URL(request.url).searchParams.get('secret'), secrets);
  if (!auth.ok) {
    // Say WHY in the logs (header names only, never values) so a mis-set secret is easy to spot. Capped so strangers can't flood it.
    console.error('[playbook] webhook rejected:', auth.hint);
    if (await allow('webhook_reject', 'all', 30, HOUR)) await logSync(db, 'webhook', 'failed', `Rejected (401): ${auth.hint}`);
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try { body = parseBody(raw, request.headers.get('content-type')); } catch {
    await logSync(db, 'webhook', 'failed', 'Body was not valid JSON or form data');
    return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  }

  const type = eventType(body);
  const sale = parseSale(body);
  if (isTestEvent(body)) {
    // Selar's "Send test": prove the connection works without creating a buyer or sending an email.
    await logSync(db, 'webhook', 'ok', `Test event received (auth: ${auth.via}, event: ${type ?? 'n/a'}). ${sale ? `Would record: ${describeSale(sale)}` : 'Could not find a buyer email in it'}`);
    return NextResponse.json({ ok: true, test: true });
  }
  if (!isSaleEvent(type)) {
    await logSync(db, 'webhook', 'ignored', `Event ${type} is not a sale${sale ? `: ${describeSale(sale)}` : ''}`);
    return NextResponse.json({ ok: true, ignored: true });
  }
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

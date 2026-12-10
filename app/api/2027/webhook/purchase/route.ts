import { NextResponse } from 'next/server';
import { normalizeEmail } from '@/lib/playbook/codes';
import { pbAdminClient, pbConfigured } from '@/lib/playbook/db';
import { verifyWebhook } from '@/lib/playbook/webhook';

// Optional: records a purchase the moment a sender (Zapier's Selar "New Sale" trigger, or anything else) reports it.
// Selar has no documented webhook of its own, so CSV import and order codes remain the primary routes.
// POST JSON { email, name?, order_id?, purchased_at? } with `Authorization: Bearer <PLAYBOOK_WEBHOOK_SECRET>`
// or an `x-playbook-signature` HMAC-SHA256 of the raw body.
export async function POST(request: Request) {
  const secret = process.env.PLAYBOOK_WEBHOOK_SECRET;
  if (!secret || !pbConfigured()) return NextResponse.json({ error: 'Not configured' }, { status: 503 });

  const raw = await request.text();
  if (raw.length > 10_000) return NextResponse.json({ error: 'Too large' }, { status: 413 });
  if (!verifyWebhook(raw, request.headers, secret)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: Record<string, unknown>;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }

  const email = normalizeEmail(body.email);
  if (!email) return NextResponse.json({ error: 'Valid email required' }, { status: 400 });
  const when = typeof body.purchased_at === 'string' ? new Date(body.purchased_at) : null;

  const { error } = await pbAdminClient().from('pb_purchases').upsert(
    {
      email,
      name: typeof body.name === 'string' ? body.name.trim().slice(0, 120) || null : null,
      order_id: typeof body.order_id === 'string' ? body.order_id.trim().slice(0, 120) || null : null,
      purchased_at: when && !Number.isNaN(when.getTime()) ? when.toISOString() : new Date().toISOString(),
      source: 'webhook',
    },
    { onConflict: 'email' },
  );
  if (error) {
    console.error('[playbook] webhook upsert failed', error.message);
    return NextResponse.json({ error: 'Could not save' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

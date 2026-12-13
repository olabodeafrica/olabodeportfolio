import { NextResponse } from 'next/server';
import { pbAdminClient, pbConfigured, pbUserClient } from '@/lib/playbook/db';
import { safeNext } from '@/lib/playbook/origin';
import { HOUR, allow } from '@/lib/playbook/rate-limit';
import { finishSignIn } from '@/lib/playbook/signin';
import { verifyTicket } from '@/lib/playbook/ticket';

export const runtime = 'nodejs';

// POST from the confirm page: check the signed ticket, mint a fresh one-time token, sign in, and go.
export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const go = (path: string) => NextResponse.redirect(new URL(path, origin), 303);
  if (!pbConfigured()) return go('/2027/login?error=1');

  const form = await request.formData().catch(() => null);
  const ticket = verifyTicket(typeof form?.get('t') === 'string' ? (form!.get('t') as string) : null);
  if (!ticket) return go('/2027/login?error=1');
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!(await allow('ticket', ip, 30, HOUR)) || !(await allow('ticket_email', ticket.e, 10, HOUR))) return go('/2027/login?error=1');

  const { data, error } = await pbAdminClient().auth.admin.generateLink({ type: 'magiclink', email: ticket.e });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) { console.error('[playbook] ticket link failed', error?.message); return go('/2027/login?error=1'); }

  const sb = await pbUserClient();
  const { error: verr } = await sb.auth.verifyOtp({ type: 'email', token_hash: tokenHash });
  if (verr) { console.error('[playbook] ticket verify failed', verr.message); return go('/2027/login?error=1'); }
  return go(await finishSignIn(sb, safeNext(ticket.n)));
}

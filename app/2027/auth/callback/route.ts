import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { isAdmin } from '@/lib/admin-auth';
import { activatePurchase, ensureProfile } from '@/lib/playbook/access';
import { pbUserClient } from '@/lib/playbook/db';
import { safeNext } from '@/lib/playbook/origin';

// Landing point for the emailed sign-in link. Handles both flavours Supabase can send:
//   ?code=…                       (PKCE: needs the same browser that asked for the link)
//   ?token_hash=…&type=email      (works on any browser; needs the email template set up, see README)
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get('next'));
  const fail = (path = '/2027/login?error=1') => NextResponse.redirect(new URL(path, url.origin));

  const sb = await pbUserClient();
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;

  let ok = false;
  if (code) ok = !(await sb.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await sb.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  if (!ok) return fail();

  const { data: { user } } = await sb.auth.getUser();
  if (!user) return fail();

  if (!(await activatePurchase(user))) {
    // Verified email, but no purchase attached to it: no dashboard, no lingering session.
    await sb.auth.signOut();
    return fail(`/2027/waitlist?email=${encodeURIComponent(user.email ?? '')}`);
  }
  await ensureProfile(user);
  return NextResponse.redirect(new URL((isAdmin(user) as boolean) && next === '/2027/onboarding' ? '/2027/admin' : next, url.origin));
}

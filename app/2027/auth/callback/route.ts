import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { pbUserClient } from '@/lib/playbook/db';
import { safeNext } from '@/lib/playbook/origin';
import { finishSignIn } from '@/lib/playbook/signin';

// Landing point for Supabase's own emailed links (kept for old emails and the fallback path). Handles:
//   ?code=…                       (PKCE: needs the same browser that asked for the link)
//   ?token_hash=…&type=email      (works on any browser)
// Our own emails go through /2027/auth/confirm instead (see lib/playbook/signin.ts).
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get('next'));
  const sb = await pbUserClient();
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;

  let ok = false;
  if (code) ok = !(await sb.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await sb.auth.verifyOtp({ type, token_hash: tokenHash })).error;
  if (!ok) return NextResponse.redirect(new URL('/2027/login?error=1', url.origin));
  return NextResponse.redirect(new URL(await finishSignIn(sb, next), url.origin));
}

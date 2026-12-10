import { NextResponse } from 'next/server';
import { stopReminders } from '@/lib/playbook/unsubscribe';

// RFC 8058 one-click unsubscribe target (the List-Unsubscribe header in reminder emails). POST only:
// link scanners that merely GET a URL must not be able to unsubscribe someone by accident.
export async function POST(request: Request) {
  const ok = await stopReminders(new URL(request.url).searchParams.get('token') ?? '');
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}

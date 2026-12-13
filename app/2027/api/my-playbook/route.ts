import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin-auth';
import { getAccess } from '@/lib/playbook/access';
import { pbAdminClient } from '@/lib/playbook/db';
import { allow, HOUR } from '@/lib/playbook/rate-limit';
import { personalFileName, stampPlaybook } from '@/lib/playbook/stamp';

// "Download my Playbook": the clean master from the PRIVATE bucket, stamped with this buyer's name, masked email and
// order on every page, plus a hidden fingerprint. Needs Node (pdf-lib, fonts), so it can never run on the edge.
// Stamped copies are generated on demand, not stored: nothing personal is kept besides the download log.
export const runtime = 'nodejs';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

const MASTER_PATH = process.env.PLAYBOOK_MASTER_PATH || 'master/The-2027-Life-Playbook-by-Olabode-Ogunfuye.pdf';
// Re-fetched every 10 minutes (or when PLAYBOOK_MASTER_VERSION changes), so uploading a corrected master takes effect without a redeploy.
let masterCache: { version: string; bytes: Uint8Array; at: number } | null = null;
const MASTER_TTL_MS = 10 * 60 * 1000;

export async function GET() {
  const marks: [string, number][] = [];
  let t0 = Date.now();
  const mark = (n: string) => { marks.push([n, Date.now() - t0]); t0 = Date.now(); };

  const { user, activated } = await getAccess();
  mark('auth');
  if (!user || !activated) return new NextResponse('Please sign in with the email you bought with.', { status: 401 });

  const secret = process.env.PLAYBOOK_STAMP_SECRET;
  if (!secret) return new NextResponse('Downloads are not set up yet.', { status: 503 });
  if (!(await allow('download', user.id, 5, HOUR))) {
    return new NextResponse('That is a lot of downloads in an hour. Please try again later.', { status: 429, headers: { 'Retry-After': '3600' } });
  }
  mark('limit');

  const db = pbAdminClient();
  const version = process.env.PLAYBOOK_MASTER_VERSION || '1';
  if (!masterCache || masterCache.version !== version || Date.now() - masterCache.at > MASTER_TTL_MS) {
    const { data, error } = await db.storage.from('playbook').download(MASTER_PATH);
    if (error || !data) {
      console.error('[playbook] master PDF missing', error?.message);
      return new NextResponse('The Playbook file is not available right now. Please email Olabode.', { status: 503 });
    }
    masterCache = { version, bytes: new Uint8Array(await data.arrayBuffer()), at: Date.now() };
  }
  mark('master');

  const { data: purchase } = await db.from('pb_purchases').select('id, name, email, order_id').eq('activated_user_id', user.id).maybeSingle();
  const admin: boolean = isAdmin(user);
  if (!purchase && !admin) return new NextResponse('No purchase found for this account.', { status: 403 });
  const { data: profile } = await db.from('pb_profiles').select('name').eq('id', user.id).maybeSingle();
  mark('lookup');

  const buyer = {
    name: purchase?.name || profile?.name || (user.email ?? '').split('@')[0] || 'the buyer',
    email: purchase?.email || user.email || '',
    orderId: purchase?.order_id ?? (admin ? 'ADMIN' : null),
  };
  let result: Awaited<ReturnType<typeof stampPlaybook>>;
  try {
    result = await stampPlaybook(masterCache.bytes, buyer, { secret, version });
  } catch (err) {
    console.error('[playbook] stamping failed', err instanceof Error ? err.message : err);
    return new NextResponse('Could not prepare your copy. Please try again.', { status: 500 });
  }
  mark('stamp');

  await db.from('pb_download_log').insert({ user_id: user.id, purchase_id: purchase?.id ?? null, master_version: version, copy_id: result.fingerprint });

  return new NextResponse(Buffer.from(result.pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${personalFileName(buyer.name)}"`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
      'Server-Timing': marks.map(([n, ms]) => `${n};dur=${ms}`).join(', '),
    },
  });
}

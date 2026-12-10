import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isAdmin } from '@/lib/admin-auth';
import { CodesForm, ImportForm } from '@/components/playbook/AdminForms';
import { PbFooter, PbHeader } from '@/components/playbook/PbShell';
import { pbAdminClient, pbUserClient } from '@/lib/playbook/db';

export const metadata: Metadata = { title: { absolute: 'Admin — 2027 Playbook' }, robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;

export default async function PlaybookAdmin() {
  const { data: { user } } = await (await pbUserClient()).auth.getUser();
  if (!user) redirect('/2027/login');
  if (!isAdmin(user)) redirect('/2027');

  const db = pbAdminClient();
  const head = { count: 'exact', head: true } as const;
  const [buyers, activated, codesLeft, waitlist] = await Promise.all([
    count(db.from('pb_purchases').select('id', head)),
    count(db.from('pb_purchases').select('id', head).not('activated_user_id', 'is', null)),
    count(db.from('pb_activation_codes').select('id', head).is('used_at', null)),
    count(db.from('pb_waitlist').select('id', head)),
  ]);
  const { data: recent } = await db.from('pb_purchases').select('email, name, source, purchased_at, activated_user_id').order('created_at', { ascending: false }).limit(15);

  return (
    <div className="pb-wrap">
      <PbHeader />
      <main id="main" className="pb-auth pb-admin">
        <h1>Playbook admin</h1>
        <dl className="pb-stats">
          <div><dt>Buyers</dt><dd>{buyers}</dd></div>
          <div><dt>Activated</dt><dd>{activated}</dd></div>
          <div><dt>Unused codes</dt><dd>{codesLeft}</dd></div>
          <div><dt>Waitlist</dt><dd>{waitlist}</dd></div>
        </dl>

        <h2 className="pb-auth__sub">Import Selar sales</h2>
        <p className="pb-auth__lede">Upload the sales CSV. Rows are matched on email, so re-uploading the same file is safe.</p>
        <ImportForm />

        <h2 className="pb-auth__sub">Order codes</h2>
        <p className="pb-auth__lede">One-time codes to send a buyer personally (a different email, a gift, a support case). Each works for one person, so never paste one into the Selar delivery message.</p>
        <CodesForm />

        <h2 className="pb-auth__sub">Latest buyers</h2>
        <ul className="pb-fine pb-recent">
          {(recent ?? []).map((p, i) => (
            <li key={i}>{p.email ?? 'order code (unclaimed)'} · {p.source} · {p.activated_user_id ? 'activated' : 'not yet'}</li>
          ))}
          {!recent?.length && <li>No buyers yet.</li>}
        </ul>
      </main>
      <PbFooter />
    </div>
  );
}

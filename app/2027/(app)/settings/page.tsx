import type { Metadata } from 'next';
import Link from 'next/link';
import { DeleteForm, PasswordForm, PreferencesForm } from '@/components/playbook/SettingsForms';
import { requireMember } from '@/lib/playbook/access';

export const metadata: Metadata = { title: { absolute: 'Settings — The 2027 Life Playbook' } };

export default async function Settings() {
  const { user, profile } = await requireMember({ onboarded: false, next: '/2027/settings' });
  return (
    <div className="pb-admin">
      <h1 className="pb-settings__h1">Settings</h1>
      <p className="pb-fine">Signed in as {user.email}</p>

      <h2 className="pb-auth__sub">Reminders and preferences</h2>
      <PreferencesForm v={{
        name: profile.name ?? '', word: profile.word_2027 ?? '', day: profile.reminder_day, time: profile.reminder_time.slice(0, 5),
        timezone: profile.timezone, currency: profile.currency, enabled: profile.reminder_consent,
      }} />

      <h2 className="pb-auth__sub">Password (optional)</h2>
      <p className="pb-auth__lede">You can always sign in with an email link. Set a password if you would rather use one.</p>
      <PasswordForm />

      <h2 className="pb-auth__sub">Your data</h2>
      <p className="pb-auth__lede">Download everything held about you as a JSON file.</p>
      <p><a href="/2027/settings/export" className="pb-btn" download>Export my data</a></p>
      <p className="pb-fine">See the <Link href="/2027/privacy">privacy notice</Link> for how your data is used.</p>

      <h2 className="pb-auth__sub">Delete my account</h2>
      <DeleteForm />
    </div>
  );
}

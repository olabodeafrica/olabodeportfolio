import type { Metadata } from 'next';
import { PbFooter, PbHeader } from '@/components/playbook/PbShell';
import { PERSON } from '@/lib/site';

export const metadata: Metadata = {
  title: { absolute: 'Privacy notice — The 2027 Life Playbook' },
  description: 'How The 2027 Life Playbook dashboard collects, uses and protects your personal data, under the Nigeria Data Protection Act 2023.',
  alternates: { canonical: '/2027/privacy' },
};

export default function Privacy() {
  return (
    <div className="pb-wrap">
      <PbHeader />
      <main id="main" className="pb-auth pb-legal">
        <h1>Privacy notice</h1>
        <p className="pb-fine">The 2027 Life Playbook dashboard · Last updated 10 December 2026</p>
        <p className="pb-auth__lede">
          This notice explains what personal data the dashboard at olabode.africa/2027 collects, why, who handles it, and your rights.
          It is written to meet the Nigeria Data Protection Act 2023 (NDPA).
        </p>

        <h2>Who is responsible</h2>
        <p>Olabode Ogunfuye, Lagos, Nigeria, is the data controller. Contact: <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>.</p>

        <h2>What we collect, and why</h2>
        <ul>
          <li><strong>Account and purchase details</strong> (email, first name, order reference): to confirm you bought the Playbook and to sign you in. Lawful basis: performing our contract with you.</li>
          <li><strong>What you enter</strong> (your word for 2027, goals and numbers, habits, weekly check-ins including money figures): to run your dashboard. Lawful basis: performing our contract with you. Only you can see it. Not even other members can.</li>
          <li><strong>Reminder preferences</strong> (day, time, time zone) and your email: to send the weekly reset email you opted into. Lawful basis: your consent, which you can withdraw at any time in Settings or with the unsubscribe link in any reminder.</li>
          <li><strong>Waitlist email</strong>, if you join it: to tell you about the Playbook. Lawful basis: your consent.</li>
          <li><strong>Security data</strong> (a scrambled, one-way hash of your IP address and email, to limit repeated sign-up and login attempts): to keep the service safe. Lawful basis: legitimate interest. The raw values are not stored.</li>
        </ul>
        <p>We do not sell your data, and we do not use it for advertising.</p>

        <h2>Analytics</h2>
        <p>
          The public pages (the landing page and this notice) may use Microsoft Clarity to understand how visitors use them.
          Clarity is switched off everywhere you are signed in. Your dashboard, goals, check-ins and money figures are never recorded.
        </p>

        <h2>Who else handles your data</h2>
        <ul>
          <li><strong>Supabase</strong>: database and sign-in.</li>
          <li><strong>Vercel</strong>: website hosting.</li>
          <li><strong>Google (Gmail)</strong>: delivery of sign-in links and reminder emails.</li>
          <li><strong>Selar</strong>: where you bought the Playbook. Selar has its own privacy terms.</li>
        </ul>
        <p>
          These providers may process data on servers outside Nigeria. Where that happens we rely on their contractual and security
          commitments to protect it to a standard consistent with the NDPA.
        </p>

        <h2>How long we keep it</h2>
        <p>
          Your dashboard data is kept until you delete your account. Deleting it (Settings, Delete my account) permanently removes your
          account, goals, habits and check-ins straight away. We keep the sales record of your purchase (email and order reference) for
          bookkeeping and so a repeat buyer is recognised, and nothing else.
        </p>

        <h2>Your rights</h2>
        <p>You can ask to access, correct, export or delete your data, to withdraw consent, and to object to processing. Most of this you can do yourself:</p>
        <ul>
          <li><strong>Export my data</strong> in Settings downloads everything as a JSON file.</li>
          <li><strong>Delete my account</strong> in Settings erases it.</li>
          <li><strong>Reminders</strong> can be turned off in Settings or with the unsubscribe link in any reminder.</li>
        </ul>
        <p>
          For anything else, email <a href={`mailto:${PERSON.email}`}>{PERSON.email}</a>. You also have the right to complain to the
          Nigeria Data Protection Commission (NDPC).
        </p>

        <h2>Security</h2>
        <p>
          Each person&apos;s data is separated at database level, so one member cannot read another&apos;s. Access is by emailed link or password,
          connections are encrypted, and activation codes are stored only as hashes.
        </p>

        <h2>Changes</h2>
        <p>If this notice changes in a way that matters, the date above will change and, for reminder emails, we will tell you.</p>
      </main>
      <PbFooter />
    </div>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import TrackedLink from '@/components/playbook/TrackedLink';
import { PB_DESCRIPTION, PB_TAGLINE, PB_TITLE, SELAR_URL } from '@/lib/playbook-config';
import { abs } from '@/lib/site';

const TITLE = `${PB_TITLE}: ${PB_TAGLINE}`;

export const metadata: Metadata = {
  title: { absolute: `${PB_TITLE} — ${PB_TAGLINE}` },
  description: PB_DESCRIPTION,
  alternates: { canonical: '/2027' },
  openGraph: { type: 'website', url: '/2027', title: TITLE, description: PB_DESCRIPTION },
  twitter: { card: 'summary_large_image', title: TITLE, description: PB_DESCRIPTION },
};

const BUILD = [
  { letter: 'B', title: 'Begin with honesty', color: 'var(--terracotta)', text: 'var(--terracotta-ink)', body: 'Look at where you really are across eight life areas before you decide where to go.' },
  { letter: 'U', title: 'Unpack your vision', color: 'var(--saffron)', text: 'var(--ink)', body: 'Turn a vague "better 2027" into a picture you can describe, anchored by one word for the year.' },
  { letter: 'I', title: 'Identify your Big 3', color: 'var(--green)', text: 'var(--green)', body: 'Choose three goals. Give each a scoreboard number, a starting point and a target.' },
  { letter: 'L', title: 'Lay the foundations', color: 'var(--blue)', text: 'var(--blue)', body: 'Pick up to three keystone habits, each with a tiny version for the days that go badly.' },
  { letter: 'D', title: 'Do it weekly', color: 'var(--plum)', text: 'var(--plum)', body: 'A 15-minute weekly reset keeps the plan alive: one thing, your moves, a quick honest check-in.' },
];

const INSIDE = [
  { t: 'Filled example pages', d: 'See how each page looks completed before you write your own.' },
  { t: 'Fillable on any device', d: 'Type straight into the PDF on your phone, tablet or laptop. Print it if you prefer pen.' },
  { t: 'Nigerian holidays and 2027 dates', d: 'Public holidays and the 2027 calendar are already marked, so planning starts from reality.' },
  { t: 'A 15-minute weekly reset', d: 'One repeatable page for each of the 52 weeks, plus a review week at the end of every sprint.' },
];

const DASH = [
  { t: 'Big 3 progress', d: 'A progress bar and sparkline for each goal, updated from your weekly check-in.' },
  { t: 'Habit streaks', d: 'Tick habits in one tap. One missed day a week is forgiven, so a single slip does not wipe your streak.' },
  { t: 'Weekly check-in', d: 'Under two minutes on a phone, saved as you type.' },
  { t: 'Sunday reminders', d: 'An email at the day and time you choose, with a one-tap link to this week.' },
];

const FAQ = [
  { q: 'Is this a physical book?', a: 'No. It is a digital download: a 177-page fillable PDF, delivered by Selar after you pay.' },
  { q: 'Does it work on my phone?', a: 'Yes. Open the PDF in a reader that supports forms, such as Adobe Acrobat Reader, on your phone or computer. The dashboard is built phone-first and can be added to your home screen.' },
  { q: 'I am outside Nigeria. Is it still useful?', a: 'Yes. The Nigerian holidays are marked for those who need them, and everything else is universal. In the dashboard you can set your own currency and time zone. Selar shows the payment options available in your country at checkout.' },
  { q: 'It is already February (or later). Is it too late?', a: 'No. Start with the current week and skip the past. The Playbook runs on weekly resets, not a perfect January. If you step away for a while, the dashboard welcomes you back without a list of missed weeks.' },
  { q: 'Is it faith-friendly?', a: 'Yes. "Faith & Inner Life" is one of the eight life areas. Use it in the way that fits your faith, or simply as space for reflection.' },
  { q: 'Who gets the dashboard?', a: 'Everyone who buys the Playbook. Activate it with the email you purchased with, or with the order code from your delivery message.' },
];

export default function PlaybookLanding() {
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: TITLE,
          description: PB_DESCRIPTION,
          url: abs('/2027'),
          isPartOf: { '@type': 'WebSite', url: abs('/') },
        }}
      />

      <div className="pb-wrap">
        <header className="pb-top">
          <Link href="/2027" className="pb-brand">2027 <span>Playbook</span></Link>
          <nav className="pb-top__nav" aria-label="Playbook">
            <Link href="/2027/login">Sign in</Link>
            <Link href="/2027/register" className="pb-btn pb-btn--sm pb-btn--ink">Activate</Link>
          </nav>
        </header>

        <main id="main">
          <section className="pb-hero" aria-labelledby="hero-title">
            <p className="pb-eyebrow">A planner and dashboard for 2027</p>
            <h1 id="hero-title">{PB_TITLE}</h1>
            <p className="pb-hero__tag">{PB_TAGLINE}</p>
            <p className="pb-hero__lede">
              A 177-page fillable planner, plus a private dashboard that tracks your Big 3 goals,
              habit streaks and a 15-minute weekly check-in all year.
            </p>
            <div className="pb-hero__cta">
              <TrackedLink event="playbook_buy_click" href={SELAR_URL} className="pb-btn pb-btn--primary" external>
                Get the Playbook
              </TrackedLink>
              <TrackedLink event="playbook_activate_click" href="/2027/register" className="pb-btn">
                Activate my dashboard
              </TrackedLink>
            </div>
            <p className="pb-hero__note">Already bought it? Activate your dashboard with your purchase email or order code.</p>
            <div className="pb-stripe" aria-hidden="true">
              <i style={{ background: 'var(--terracotta)' }} /><i style={{ background: 'var(--saffron)' }} />
              <i style={{ background: 'var(--green)' }} /><i style={{ background: 'var(--blue)' }} /><i style={{ background: 'var(--plum)' }} />
            </div>
          </section>

          <section className="pb-sec" aria-labelledby="build-title">
            <h2 id="build-title">The BUILD method</h2>
            <p className="pb-sec__lede">Five steps from a hopeful list to a year you can actually measure.</p>
            <div className="pb-cards pb-cards--5">
              {BUILD.map(b => (
                <article key={b.letter} className="pb-card" style={{ '--c': b.color, '--c-text': b.text } as React.CSSProperties}>
                  <div className="pb-card__letter" aria-hidden="true">{b.letter}</div>
                  <h3>{b.title}</h3>
                  <p>{b.body}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="pb-sec" aria-labelledby="inside-title">
            <h2 id="inside-title">What&apos;s inside</h2>
            <ul className="pb-list pb-list--2">
              {INSIDE.map(i => <li key={i.t}><strong>{i.t}</strong>{i.d}</li>)}
            </ul>
          </section>

          <section className="pb-sec" aria-labelledby="dash-title">
            <h2 id="dash-title">The dashboard</h2>
            <p className="pb-sec__lede">Your PDF is where you think. The dashboard is where you keep score.</p>
            <ul className="pb-list pb-list--2">
              {DASH.map(i => <li key={i.t}><strong>{i.t}</strong>{i.d}</li>)}
              <li>
                <strong>Mastermind circles <span className="pb-badge">Coming soon</span></strong>
                Share your weekly wins with a small accountability group.
              </li>
            </ul>
          </section>

          <section className="pb-sec" aria-labelledby="faq-title">
            <h2 id="faq-title">Questions</h2>
            <div className="pb-faq">
              {FAQ.map(f => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="pb-final" aria-labelledby="final-title">
            <h2 id="final-title">Make 2027 the year you kept score.</h2>
            <p>Start this week. It takes fifteen minutes.</p>
            <div className="pb-hero__cta">
              <TrackedLink event="playbook_buy_click" href={SELAR_URL} className="pb-btn pb-btn--primary" external>Get the Playbook</TrackedLink>
              <TrackedLink event="playbook_activate_click" href="/2027/register" className="pb-btn">Activate my dashboard</TrackedLink>
            </div>
          </section>
        </main>

        <footer className="pb-foot">
          <div className="pb-foot__row">
            <span>By Olabode Ogunfuye</span>
            <span>
              <Link href="/2027/privacy">Privacy</Link> &nbsp;·&nbsp; <Link href="/">Back to olabode.africa</Link>
            </span>
          </div>
        </footer>
      </div>
    </>
  );
}

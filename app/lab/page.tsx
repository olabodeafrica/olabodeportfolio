import type { Metadata } from 'next';
import Link from 'next/link';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import JsonLd from '@/components/JsonLd';
import { LAB_TOOLS } from '@/data/lab';
import { PERSON_ID } from '@/lib/schema';
import { SITE, abs, alternates } from '@/lib/site';
import './lab.css';

const TITLE = 'Lab — Interactive AI tools';
const DESCRIPTION =
  'Small interactive tools that make AI concepts practical: context windows, prompt design and more. Built while learning, free to use and reuse.';

export const metadata: Metadata = {
  title: 'Lab',
  description: DESCRIPTION,
  alternates: alternates('/lab'),
  openGraph: { url: '/lab', title: TITLE, description: DESCRIPTION },
  twitter: { title: TITLE, description: DESCRIPTION },
};

export default function LabIndex() {
  return (
    <>
      <Nav />
      <main className="lab container">
        <header className="lab__head">
          <p className="eyebrow">Lab</p>
          <h1 className="lab__title">Hands-on tools for understanding AI.</h1>
          <p className="lab__lede">
            Concepts I&apos;m learning, turned into things you can try. Each tool takes a couple of
            minutes and leaves you with something you can use in your own work.
          </p>
        </header>

        <section className="lab-grid" aria-label="Tools">
          {LAB_TOOLS.map(t => (
            <Link key={t.slug} href={`/lab/${t.slug}`} className="lab-tile">
              <h2 className="lab-tile__title">{t.title}</h2>
              <p className="lab-tile__desc">{t.summary}</p>
              <ul className="lab__chips" aria-label="Concepts covered">
                {t.concepts.map(c => <li key={c}>{c}</li>)}
              </ul>
              <span className="link-arrow">Try it <span aria-hidden="true">&rarr;</span></span>
            </Link>
          ))}
        </section>
        <p className="lab-soon">More tools are on the way.</p>
      </main>
      <Footer />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          '@id': `${SITE.url}/lab#lab`,
          url: abs('/lab'),
          name: TITLE,
          description: DESCRIPTION,
          inLanguage: SITE.language,
          author: { '@id': PERSON_ID },
          hasPart: LAB_TOOLS.map(t => ({ '@type': 'WebApplication', name: t.title, url: abs(`/lab/${t.slug}`) })),
        }}
      />
    </>
  );
}

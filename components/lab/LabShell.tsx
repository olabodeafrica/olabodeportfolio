import Link from 'next/link';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import type { LabTool } from '@/data/lab';
import '@/app/lab/lab.css';

/** Shared layout for every Lab tool: header, the interactive part, then a link back to the Lab. */
export default function LabShell({ tool, children }: { tool: LabTool; children: React.ReactNode }) {
  return (
    <>
      <Nav />
      <main className="lab container">
        <header className="lab__head lab__head--tool">
          <Link href="/lab" className="lab__back">&larr; Lab</Link>
          <h1 className="lab__title lab__title--tool">{tool.title}</h1>
          <p className="lab__lede">{tool.intro}</p>
          <ul className="lab__chips" aria-label="Concepts covered">
            {tool.concepts.map(c => <li key={c}>{c}</li>)}
            <li>{tool.duration}</li>
          </ul>
        </header>
        {children}
        <p className="lab__more"><Link href="/lab" className="link-arrow">More tools <span aria-hidden="true">&rarr;</span></Link></p>
      </main>
      <Footer />
    </>
  );
}

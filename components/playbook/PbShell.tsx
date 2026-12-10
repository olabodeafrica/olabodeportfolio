import Link from 'next/link';

export function PbHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="pb-top">
      <span className="pb-brand">
        <Link href="/">Olabode</Link>
        <Link href="/2027"><span>2027 Playbook</span></Link>
      </span>
      <nav className="pb-top__nav" aria-label="Playbook">{children}</nav>
    </header>
  );
}

export function PbFooter() {
  return (
    <footer className="pb-foot">
      <div className="pb-foot__row">
        <span>By Olabode Ogunfuye</span>
        <span>
          <Link href="/2027/privacy">Privacy</Link> &nbsp;·&nbsp; <Link href="/">Back to olabode.africa</Link>
        </span>
      </div>
    </footer>
  );
}

/** Centered card used by register, login, waitlist and similar single-purpose pages. */
export function PbAuthPage({ title, lede, children }: { title: string; lede?: string; children: React.ReactNode }) {
  return (
    <div className="pb-wrap">
      <PbHeader />
      <main id="main" className="pb-auth">
        <h1>{title}</h1>
        {lede && <p className="pb-auth__lede">{lede}</p>}
        {children}
      </main>
      <PbFooter />
    </div>
  );
}

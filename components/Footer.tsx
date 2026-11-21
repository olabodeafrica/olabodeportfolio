export default function Footer() {
  return (
    <footer id="contact" className="footer">
      <div className="footer__cta container">
        <h2 className="footer__cta-title">Let&apos;s build something people actually use.</h2>
        <div className="footer__cta-actions">
          <a href="mailto:olabode.africa@gmail.com" className="btn btn--inverse">Email me</a>
          <a
            href="https://www.linkedin.com/in/olabodeafrica/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn--inverse-ghost"
          >
            Connect on LinkedIn
          </a>
        </div>
      </div>

      <div className="footer__inner container">
        <div className="footer__brand">
          <span className="nav__logo">Olabode</span>
          <p>Product Leader &mdash; Banking, Payments &amp; Agentic AI.</p>
          <p className="footer__since">Lagos, Nigeria &middot; Open to remote and relocation &middot; Since 2014</p>
        </div>
        <div className="footer__nav">
          <div>
            <h5>More</h5>
            <a href="/#work">Work</a>
            <a href="/blog">Writing</a>
            <a href="/lab">Lab</a>
            <a href="/#about">About</a>
          </div>
          <div>
            <h5>Social</h5>
            <a href="https://www.linkedin.com/in/olabodeafrica/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <a href="https://x.com/olabode_africa" target="_blank" rel="noopener noreferrer">Twitter / X</a>
            <a href="#">Medium</a>
          </div>
          <div>
            <h5>Contact</h5>
            <a href="mailto:olabode.africa@gmail.com">Email</a>
            <a href="tel:+2348100694808">+234 810 069 4808</a>
            <a href="#">Book a call</a>
          </div>
        </div>
      </div>
      <div className="footer__copy container">
        <small>&copy; 2026 Olabode Ogunfuye. All rights reserved.</small>
      </div>
    </footer>
  );
}

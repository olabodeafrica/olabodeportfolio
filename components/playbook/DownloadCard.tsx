/** "Download my Playbook". Hidden until PLAYBOOK_STAMP_SECRET is set, so buyers never see a button that can't work yet. */
export default function DownloadCard({ blurb = 'Your personal copy, ready to fill in. It takes about 10 seconds to prepare.', narrow = false }: { blurb?: string; narrow?: boolean }) {
  if (!process.env.PLAYBOOK_STAMP_SECRET) return null;
  return (
    <div className={`pb-cta${narrow ? ' pb-cta--narrow' : ''}`}>
      <div>
        <strong>Your Playbook PDF</strong>
        <span>{blurb}</span>
      </div>
      <a href="/2027/api/my-playbook" className="pb-btn pb-btn--sm" download>Download my Playbook</a>
    </div>
  );
}

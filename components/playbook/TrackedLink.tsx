'use client';
import { track } from '@/lib/analytics';

/** Plain anchor that fires an anonymous Clarity event on click (no personal data). */
export default function TrackedLink({
  event, href, className, children, external,
}: { event: string; href: string; className?: string; children: React.ReactNode; external?: boolean }) {
  return (
    <a
      href={href}
      className={className}
      onClick={() => track(event)}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  );
}

import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from '@/lib/og';

export const alt = 'Lab by Olabode Ogunfuye';
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    eyebrow: 'Lab',
    title: 'Hands-on tools for understanding AI.',
    section: 'Lab',
  });
}

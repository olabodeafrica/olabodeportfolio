import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from '@/lib/og';

export const alt = 'The 2027 Life Playbook: Plan it. Live it. Track it.';
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return renderOgCard({
    eyebrow: 'Plan it. Live it. Track it.',
    title: 'The 2027 Life Playbook',
    footer: '177-page fillable planner + weekly dashboard',
    section: 'olabode.africa/2027',
    theme: { bg: '#FBF6EE', ink: '#1E2A3A', ink3: '#4a5666', line: '#D8CDBD', accent: '#C4532F', oat: '#FFFDF9' },
  });
}

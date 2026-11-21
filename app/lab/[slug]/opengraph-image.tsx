import { LAB_TOOLS, getLabTool } from '@/data/lab';
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from '@/lib/og';

export const alt = 'Lab tool by Olabode Ogunfuye';
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return LAB_TOOLS.map(t => ({ slug: t.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getLabTool(slug);
  return renderOgCard({
    eyebrow: tool?.concepts[0] ?? 'Lab',
    title: tool?.title ?? 'Lab',
    footer: tool ? `Interactive · ${tool.duration}` : undefined,
    section: 'Lab',
  });
}

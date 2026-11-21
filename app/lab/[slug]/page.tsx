import type { ComponentType } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import LabShell from '@/components/lab/LabShell';
import MemoryTest from '@/components/lab/MemoryTest';
import { LAB_TOOLS, getLabTool } from '@/data/lab';
import { PERSON_ID } from '@/lib/schema';
import { SITE, abs, alternates } from '@/lib/site';

// Map each registry slug to its interactive component.
const TOOLS: Record<string, ComponentType> = {
  'memory-test': MemoryTest,
};

export const dynamicParams = false;

export function generateStaticParams() {
  return LAB_TOOLS.map(t => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = getLabTool(slug);
  if (!tool) return {};
  const path = `/lab/${slug}`;
  return {
    title: tool.title,
    description: tool.summary,
    keywords: tool.concepts,
    alternates: alternates(path),
    openGraph: { type: 'website', url: path, title: tool.title, description: tool.summary },
    twitter: { title: tool.title, description: tool.summary },
  };
}

export default async function LabToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getLabTool(slug);
  const Tool = TOOLS[slug];
  if (!tool || !Tool) notFound();

  return (
    <>
      <LabShell tool={tool}>
        <Tool />
      </LabShell>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebApplication',
          name: tool.title,
          url: abs(`/lab/${slug}`),
          description: tool.summary,
          applicationCategory: 'EducationalApplication',
          operatingSystem: 'Any',
          inLanguage: SITE.language,
          datePublished: tool.date,
          keywords: tool.concepts.join(', '),
          author: { '@id': PERSON_ID },
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        }}
      />
    </>
  );
}

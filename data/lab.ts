// Registry of Lab tools. The /lab index, sitemap, llms.txt and OG images all read from here.
// To add a tool: build its component in components/lab/, add an entry here, and map the
// slug to the component in app/lab/[slug]/page.tsx.

export interface LabTool {
  slug: string;
  title: string;
  /** One line for cards, meta descriptions and llms.txt. */
  summary: string;
  /** Longer intro shown at the top of the tool page. */
  intro: string;
  /** Concepts the tool teaches (shown as chips). */
  concepts: string[];
  /** ISO date the tool went live. */
  date: string;
  /** Rough time to complete, e.g. "2 min". */
  duration: string;
  /** Optional related blog post slug. */
  post?: string;
}

export const LAB_TOOLS: LabTool[] = [
  {
    slug: 'memory-test',
    title: 'The Memory Test',
    summary:
      'Memorise 15 words, then see which ones you kept. Your recall pattern shows the primacy-recency effect, the same bias that makes LLMs lose information in the middle of a long context window.',
    intro:
      'You will see 15 words, one at a time. Then you write down as many as you can remember. Your result shows why the start and end of a prompt matter more than the middle.',
    concepts: ['Context window', 'Primacy-recency effect', 'Prompt design'],
    date: '2026-11-21',
    duration: '2 min',
  },
];

export const getLabTool = (slug: string) => LAB_TOOLS.find(t => t.slug === slug);

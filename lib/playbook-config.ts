// Shared constants for the 2027 Life Playbook (olabode.africa/2027).

export const PB_PATH = '/2027';
export const PB_TITLE = 'The 2027 Life Playbook';
export const PB_TAGLINE = 'Plan it. Live it. Track it.';
export const PB_DESCRIPTION =
  'A 177-page fillable planner for 2027, plus a private dashboard that tracks your Big 3 goals, habit streaks and a 15-minute weekly check-in. Built for Nigeria, useful anywhere.';

/** Where "Get the Playbook" goes. Override per environment with NEXT_PUBLIC_SELAR_URL. */
export const SELAR_URL = process.env.NEXT_PUBLIC_SELAR_URL || 'https://selar.com/2027-life-playbook';

/** v2 mastermind circles. Tables exist; the UI stays hidden until this is "true". */
export const CIRCLES_ENABLED = process.env.CIRCLES_ENABLED === 'true';

export const LIFE_AREAS = [
  { id: 'self', label: 'Self & Mind' },
  { id: 'health', label: 'Health & Body' },
  { id: 'money', label: 'Money & Wealth' },
  { id: 'career', label: 'Career & Business' },
  { id: 'family', label: 'Family & Home' },
  { id: 'love', label: 'Love & Friendships' },
  { id: 'faith', label: 'Faith & Inner Life' },
  { id: 'fun', label: 'Fun, Travel & Giving' },
] as const;

export type LifeAreaId = (typeof LIFE_AREAS)[number]['id'];

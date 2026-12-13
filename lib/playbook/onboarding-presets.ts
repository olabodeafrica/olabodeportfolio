import type { LifeAreaId } from '@/lib/playbook-config';

/** Tap-to-choose ideas for the setup flow, so nobody starts from a blank box. All values stay editable. */

export const WORD_IDEAS = ['Courage', 'Focus', 'Growth', 'Consistency', 'Rest', 'Abundance', 'Discipline', 'Peace', 'Boldness', 'Clarity', 'Faith', 'Joy'];

export type GoalPreset = { title: string; metric: string; unit: string; start: number; target: number };

/** Goals can go up (save more) or down (owe less, weigh less): the dashboard handles both. */
export const GOAL_PRESETS: Record<LifeAreaId, GoalPreset[]> = {
  money: [
    { title: 'Build an emergency fund', metric: 'Amount saved', unit: '₦', start: 0, target: 500000 },
    { title: 'Pay off my debt', metric: 'Debt left to pay', unit: '₦', start: 500000, target: 0 },
    { title: 'Earn more each month', metric: 'Monthly income', unit: '₦', start: 200000, target: 400000 },
    { title: 'Start investing', metric: 'Amount invested', unit: '₦', start: 0, target: 300000 },
  ],
  health: [
    { title: 'Run a 10km race', metric: 'Longest run', unit: 'km', start: 2, target: 10 },
    { title: 'Reach a healthier weight', metric: 'My weight', unit: 'kg', start: 85, target: 75 },
    { title: 'Work out regularly', metric: 'Workouts done', unit: 'workouts', start: 0, target: 100 },
    { title: 'Sleep better', metric: 'Nights in bed by 10:30pm', unit: 'nights', start: 0, target: 200 },
  ],
  career: [
    { title: 'Launch my business', metric: 'Paying customers', unit: 'customers', start: 0, target: 20 },
    { title: 'Land a better job', metric: 'Applications sent', unit: 'applications', start: 0, target: 40 },
    { title: 'Finish a course or certification', metric: 'Lessons completed', unit: 'lessons', start: 0, target: 30 },
    { title: 'Ship my side projects', metric: 'Projects shipped', unit: 'projects', start: 0, target: 4 },
  ],
  self: [
    { title: 'Read more books', metric: 'Books finished', unit: 'books', start: 0, target: 12 },
    { title: 'Learn a new skill', metric: 'Hours practised', unit: 'hours', start: 0, target: 100 },
    { title: 'Write in a journal', metric: 'Days journaled', unit: 'days', start: 0, target: 150 },
  ],
  family: [
    { title: 'Spend quality time with family', metric: 'Family outings or dinners', unit: 'times', start: 0, target: 24 },
    { title: 'Stay close to my parents', metric: 'Calls or visits', unit: 'times', start: 0, target: 52 },
    { title: 'Save for a family goal', metric: 'Amount saved', unit: '₦', start: 0, target: 300000 },
  ],
  love: [
    { title: 'Go on regular dates', metric: 'Dates', unit: 'dates', start: 0, target: 24 },
    { title: 'Reconnect with friends', metric: 'Friends reconnected with', unit: 'friends', start: 0, target: 12 },
  ],
  faith: [
    { title: 'Pray or meditate every day', metric: 'Days of prayer or quiet time', unit: 'days', start: 0, target: 250 },
    { title: 'Read my holy book through', metric: 'Chapters read', unit: 'chapters', start: 0, target: 300 },
    { title: 'Serve my community', metric: 'Hours volunteered', unit: 'hours', start: 0, target: 50 },
  ],
  fun: [
    { title: 'Take a trip I will never forget', metric: 'Trip fund saved', unit: '₦', start: 0, target: 400000 },
    { title: 'Give to people in need', metric: 'Amount given', unit: '₦', start: 0, target: 100000 },
    { title: 'Try something new each month', metric: 'New things tried', unit: 'things', start: 0, target: 12 },
  ],
};

/** The areas as friendly cards. Labels come from LIFE_AREAS; this adds an icon and a one-line nudge. */
export const AREA_CARDS: Record<LifeAreaId, { icon: string; hint: string }> = {
  money: { icon: '💰', hint: 'Save, earn, clear debt' },
  health: { icon: '💪', hint: 'Fitness, weight, sleep' },
  career: { icon: '💼', hint: 'Work or business' },
  self: { icon: '🧠', hint: 'Learning and growth' },
  family: { icon: '🏡', hint: 'Home and loved ones' },
  love: { icon: '❤️', hint: 'Relationships, friends' },
  faith: { icon: '🙏', hint: 'Prayer, peace, purpose' },
  fun: { icon: '✈️', hint: 'Travel, joy, giving' },
};

export const UNIT_IDEAS = ['₦', '$', 'kg', 'km', 'hours', 'books', 'days', '%'];

/** Small habits, each with a "tiny version" for hard days, and the life area it usually supports. */
export type HabitIdea = { name: string; tiny: string; area: LifeAreaId };
export const HABIT_IDEAS: HabitIdea[] = [
  { name: 'Walk for 20 minutes', tiny: 'Put on my shoes and step outside', area: 'health' },
  { name: 'Read 10 pages', tiny: 'Read one page', area: 'self' },
  { name: 'Pray or meditate', tiny: 'Take three quiet breaths', area: 'faith' },
  { name: 'Write down what I spent', tiny: 'Note one purchase', area: 'money' },
  { name: 'Drink 2 litres of water', tiny: 'Drink one glass', area: 'health' },
  { name: 'Be in bed by 10:30pm', tiny: 'Phone away by 10:30pm', area: 'health' },
  { name: 'Work on my business for 30 minutes', tiny: 'Open my work and do 5 minutes', area: 'career' },
  { name: 'Call someone I love', tiny: 'Send one kind message', area: 'family' },
];

export const REMINDER_TIMES = [
  { label: 'Morning', time: '07:00', note: '7:00 AM' },
  { label: 'Midday', time: '12:00', note: '12:00 PM' },
  { label: 'Evening', time: '18:00', note: '6:00 PM' },
  { label: 'Night', time: '21:00', note: '9:00 PM' },
];

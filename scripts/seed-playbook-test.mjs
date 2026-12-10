#!/usr/bin/env node
// Seeds a Playbook test account with 11 weeks of history so the dashboard has something to show.
//
//   npm run seed:playbook                         # playbook.tester@example.com, history up to week 12
//   npm run seed:playbook -- you+pb@gmail.com 20  # your own address, history up to week 20
//
// Then set PLAYBOOK_DEV_TODAY (printed below) in .env.local, restart `npm run dev`, and sign in at
// /2027/login with "Use a password instead". Re-running resets the account's Playbook data.
// Uses SUPABASE_SERVICE_ROLE_KEY: point it at a project you are happy to put test rows in.
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'node:crypto';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.');
  process.exit(1);
}

const email = (process.argv[2] || 'playbook.tester@example.com').toLowerCase();
const nowWeek = Number(process.argv[3] || 12);
if (!Number.isInteger(nowWeek) || nowWeek < 2 || nowWeek > 52) {
  console.error('Week must be a whole number from 2 to 52.');
  process.exit(1);
}

// Same calendar as lib/playbook-calendar.ts: week 0 starts Monday 28 Dec 2026.
const DAY = 86_400_000;
const W0 = Date.UTC(2026, 11, 28);
const ymd = t => new Date(t).toISOString().slice(0, 10);
const weekStart = n => ymd(W0 + n * 7 * DAY);
const devToday = ymd(W0 + nowWeek * 7 * DAY + 2 * DAY); // Wednesday of the "current" week

// Deterministic pseudo-random so re-runs give the same picture.
let seed = 2027;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const must = (label, { data, error }) => {
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
};

async function findUser(address) {
  for (let page = 1; page < 50; page++) {
    const { users } = must('list users', await db.auth.admin.listUsers({ page, perPage: 1000 }));
    const hit = users.find(u => u.email?.toLowerCase() === address);
    if (hit || users.length < 1000) return hit ?? null;
  }
  return null;
}

const password = `pb-${randomBytes(9).toString('base64url')}`;
let user = await findUser(email);
if (user) {
  must('set password', await db.auth.admin.updateUserById(user.id, { password, email_confirm: true }));
} else {
  user = must('create user', await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { name: 'Tester' } })).user;
}
const uid = user.id;

// Purchase (what unlocks the dashboard) + onboarded profile.
must('purchase', await db.from('pb_purchases').upsert(
  { email, name: 'Tester', order_id: 'TEST-0001', source: 'selar_csv', purchased_at: '2026-12-20T10:00:00Z', activated_user_id: uid },
  { onConflict: 'email' },
));
must('profile', await db.from('pb_profiles').upsert({
  id: uid, name: 'Tester', word_2027: 'Momentum', currency: 'NGN', timezone: 'Africa/Lagos',
  reminder_day: 0, reminder_time: '18:00', reminder_consent: false, onboarded_at: '2026-12-28T09:00:00Z',
}));

// Reset this user's Playbook data (children cascade from goals, habits and check-ins).
for (const t of ['pb_checkins', 'pb_habits', 'pb_goals', 'pb_reminder_log']) must(`clear ${t}`, await db.from(t).delete().eq('user_id', uid));

const goals = must('goals', await db.from('pb_goals').insert([
  { user_id: uid, position: 1, area: 'money', title: 'Build a 6-month emergency fund', metric: 'Saved', start_value: 0, target_value: 1200000, unit: '₦', why: 'So one bad month never becomes a crisis.' },
  { user_id: uid, position: 2, area: 'health', title: 'Run a 10km race', metric: 'Longest run', start_value: 2, target_value: 10, unit: 'km', why: 'Energy for everything else.' },
  { user_id: uid, position: 3, area: 'career', title: 'Ship 4 side projects', metric: 'Projects shipped', start_value: 0, target_value: 4, unit: 'projects', why: 'Build in public, grow the portfolio.' },
]).select('id, position'));
const goal = Object.fromEntries(goals.map(g => [g.position, g.id]));

const habits = must('habits', await db.from('pb_habits').insert([
  { user_id: uid, name: 'Morning walk', tiny_version: 'Shoes on, 5 minutes', goal_id: goal[2] },
  { user_id: uid, name: 'Read 10 pages', tiny_version: 'One page', goal_id: goal[3] },
  { user_id: uid, name: 'Log spending', tiny_version: 'Open the app', goal_id: goal[1] },
]).select('id'));

// Habit ticks from week 1 to yesterday (~80% done, so streaks show the one-miss-a-week forgiveness).
const logs = [];
for (let t = W0 + 7 * DAY; ymd(t) < devToday; t += DAY) {
  for (const h of habits) if (rand() < 0.8) logs.push({ habit_id: h.id, date: ymd(t), done: true });
}
must('habit logs', await db.from('pb_habit_logs').insert(logs));

// Weekly check-ins for weeks 1..nowWeek-1, skipping one so the history is realistic.
// The current week is left open so the dashboard shows its "check in" prompt.
const skip = Math.max(2, Math.round(nowWeek * 0.6));
const ONE = ['Finish the budget sheet', 'Two long runs', 'Launch project page', 'Call mum on Sunday', 'Deep-work mornings', 'Clear the inbox backlog'];
const WINS = ['Hit every run this week.', 'Saved more than planned.', 'Shipped a small feature.', 'Kept the reading streak.', 'Said no to a bad deal.'];
const LESSONS = ['Plan the week on Sunday night, not Monday.', 'Mornings beat evenings for hard work.', 'Small saves add up quickly.', 'Rest is part of training.'];
const values = [];
for (let w = 1; w < nowWeek; w++) {
  const f = w / 52;
  values.push(
    { goal_id: goal[1], week_no: w, value: Math.round((1200000 * f * (1.4 + rand() * 0.3)) / 5000) * 5000 },
    { goal_id: goal[2], week_no: w, value: Math.min(10, Math.round((2 + 8 * f * 3.2) * 10) / 10) },
    { goal_id: goal[3], week_no: w, value: Math.min(4, Math.floor(w / 5)) },
  );
  if (w === skip) continue;
  const earned = 450000 + Math.round(rand() * 8) * 10000;
  const spent = 300000 + Math.round(rand() * 10) * 10000;
  const checkin = must(`check-in ${w}`, await db.from('pb_checkins').insert({
    user_id: uid, week_no: w, one_thing: ONE[w % ONE.length], energy: 2 + Math.floor(rand() * 4),
    earned, spent, saved: earned - spent,
    wins: WINS[w % WINS.length], lesson: LESSONS[w % LESSONS.length],
    completed_at: new Date(Date.parse(weekStart(w)) + 6 * DAY + 19 * 3600_000).toISOString(),
  }).select('id').single());
  must(`moves ${w}`, await db.from('pb_checkin_moves').insert([
    { checkin_id: checkin.id, goal_id: goal[1], move: 'Move ₦50k to savings', done: rand() < 0.85 },
    { checkin_id: checkin.id, goal_id: goal[2], move: 'Three runs, one long', done: rand() < 0.7 },
    { checkin_id: checkin.id, goal_id: goal[3], move: 'Two focused build sessions', done: rand() < 0.6 },
  ]));
}
must('goal values', await db.from('pb_goal_values').insert(values));

console.log(`
Seeded ${email}  (user ${uid})
  3 goals, ${habits.length} habits, ${logs.length} habit ticks, check-ins for weeks 1-${nowWeek - 1} (week ${skip} skipped)

1. Add to .env.local, then restart npm run dev:
     PLAYBOOK_DEV_TODAY=${devToday}
2. Open http://localhost:3000/2027/login, choose "Use a password instead":
     email:    ${email}
     password: ${password}
`);

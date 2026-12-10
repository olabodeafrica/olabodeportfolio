-- The 2027 Life Playbook (olabode.africa/2027)
-- Run once in the Supabase SQL editor. All tables are prefixed pb_ because this project is shared
-- with the portfolio admin tools.
--
-- Security model:
--   * Every user-owned table has RLS on, with policies scoped to auth.uid().
--   * pb_purchases, pb_activation_codes, pb_waitlist, pb_reminder_log and pb_rate_events have RLS on
--     and NO policies: only the Next.js server (service-role key) can touch them.
--   * Weekly check-ins contain money figures. Nothing here lets another user read pb_checkins; the v2
--     circles feature must read shared summaries through a view/function that omits money columns.

-- ---------------------------------------------------------------- profiles
create table if not exists public.pb_profiles (
  id                    uuid primary key references auth.users(id) on delete cascade,
  name                  text check (name is null or char_length(name) <= 80),
  word_2027             text check (word_2027 is null or char_length(word_2027) <= 40),
  currency              text not null default 'NGN' check (char_length(currency) = 3),
  timezone              text not null default 'Africa/Lagos',
  reminder_day          smallint not null default 0 check (reminder_day between 0 and 6), -- 0 = Sunday
  reminder_time         time not null default '18:00',
  reminder_consent      boolean not null default false,
  reminders_stopped_at  timestamptz,                       -- set by the unsubscribe link
  unsubscribe_token     uuid not null default gen_random_uuid(),
  onboarded_at          timestamptz,
  created_at            timestamptz not null default now()
);
create unique index if not exists pb_profiles_unsub_idx on public.pb_profiles (unsubscribe_token);

-- ---------------------------------------------------------------- purchases & codes (server only)
create table if not exists public.pb_purchases (
  id                 uuid primary key default gen_random_uuid(),
  email              text check (email is null or email = lower(email)),
  name               text,
  order_id           text,
  source             text not null check (source in ('selar_csv', 'code', 'webhook')),
  purchased_at       timestamptz,
  activated_user_id  uuid references auth.users(id) on delete set null,
  created_at         timestamptz not null default now()
);
-- Full (not partial) unique indexes so PostgREST upsert can use them; NULLs never collide in Postgres.
create unique index if not exists pb_purchases_email_idx on public.pb_purchases (email);
create unique index if not exists pb_purchases_order_idx on public.pb_purchases (order_id);

create table if not exists public.pb_activation_codes (
  id           uuid primary key default gen_random_uuid(),
  code_hash    text not null unique,                       -- sha256 of the normalised code; plaintext is never stored
  purchase_id  uuid not null references public.pb_purchases(id) on delete cascade,
  used_at      timestamptz,
  created_at   timestamptz not null default now()
);

create table if not exists public.pb_waitlist (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email = lower(email) and char_length(email) between 5 and 254),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- goals & habits
create table if not exists public.pb_goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  position      smallint not null check (position between 1 and 3),
  title         text not null check (char_length(title) between 1 and 140),
  area          text not null check (area in ('self','health','money','career','family','love','faith','fun')),
  metric        text not null check (char_length(metric) between 1 and 80),
  start_value   numeric not null default 0,
  target_value  numeric not null,
  unit          text not null default '' check (char_length(unit) <= 24),
  why           text check (why is null or char_length(why) <= 500),
  created_at    timestamptz not null default now(),
  unique (user_id, position)
);

create table if not exists public.pb_goal_values (
  id        uuid primary key default gen_random_uuid(),
  goal_id   uuid not null references public.pb_goals(id) on delete cascade,
  week_no   smallint not null check (week_no between 0 and 52),
  value     numeric not null,
  unique (goal_id, week_no)
);

create table if not exists public.pb_habits (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  goal_id       uuid references public.pb_goals(id) on delete set null,
  tiny_version  text check (tiny_version is null or char_length(tiny_version) <= 140),
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);
create index if not exists pb_habits_user_idx on public.pb_habits (user_id);

create table if not exists public.pb_habit_logs (
  id        uuid primary key default gen_random_uuid(),
  habit_id  uuid not null references public.pb_habits(id) on delete cascade,
  date      date not null,
  done      boolean not null default true,
  unique (habit_id, date)
);

-- ---------------------------------------------------------------- weekly check-ins
create table if not exists public.pb_checkins (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  week_no       smallint not null check (week_no between 0 and 52),
  one_thing     text check (one_thing is null or char_length(one_thing) <= 300),
  energy        smallint check (energy is null or energy between 1 and 5),
  earned        numeric check (earned is null or earned >= 0),
  spent         numeric check (spent is null or spent >= 0),
  saved         numeric,                                    -- may legitimately be negative
  wins          text check (wins is null or char_length(wins) <= 2000),
  lesson        text check (lesson is null or char_length(lesson) <= 2000),
  completed_at  timestamptz,                                -- null = autosaved draft
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, week_no)
);

create or replace function public.pb_touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists pb_checkins_touch on public.pb_checkins;
create trigger pb_checkins_touch before update on public.pb_checkins
  for each row execute function public.pb_touch_updated_at();

create table if not exists public.pb_checkin_moves (
  id          uuid primary key default gen_random_uuid(),
  checkin_id  uuid not null references public.pb_checkins(id) on delete cascade,
  goal_id     uuid not null references public.pb_goals(id) on delete cascade,
  move        text check (move is null or char_length(move) <= 300),
  done        boolean not null default false,
  unique (checkin_id, goal_id)
);

-- ---------------------------------------------------------------- reminders & rate limits (server only)
create table if not exists public.pb_reminder_log (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users(id) on delete cascade,
  week_no   smallint not null,
  sent_at   timestamptz not null default now(),
  unique (user_id, week_no)                                 -- one weekly reminder per user per week, ever
);

create table if not exists public.pb_rate_events (
  id          bigint generated always as identity primary key,
  action      text not null,
  key_hash    text not null,                                -- hash of ip / email; never raw
  created_at  timestamptz not null default now()
);
create index if not exists pb_rate_events_lookup_idx on public.pb_rate_events (action, key_hash, created_at desc);

-- ---------------------------------------------------------------- v2: mastermind circles (schema + RLS only)
create table if not exists public.pb_circles (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 80),
  owner_id     uuid not null references auth.users(id) on delete cascade,
  invite_code  text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  created_at   timestamptz not null default now()
);

create table if not exists public.pb_circle_members (
  circle_id         uuid not null references public.pb_circles(id) on delete cascade,
  user_id           uuid not null references auth.users(id) on delete cascade,
  role              text not null default 'member' check (role in ('owner', 'member')),
  share_checkins    boolean not null default false,         -- opt-in, per member
  joined_at         timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create table if not exists public.pb_circle_comments (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null references public.pb_circles(id) on delete cascade,
  checkin_id  uuid not null references public.pb_checkins(id) on delete cascade,
  author_id   uuid not null references auth.users(id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 1000),
  created_at  timestamptz not null default now()
);

create table if not exists public.pb_nudges (
  id          uuid primary key default gen_random_uuid(),
  circle_id   uuid not null references public.pb_circles(id) on delete cascade,
  from_user   uuid not null references auth.users(id) on delete cascade,
  to_user     uuid not null references auth.users(id) on delete cascade,
  message     text not null check (char_length(message) between 1 and 280),
  created_at  timestamptz not null default now()
);

-- Membership helper. SECURITY DEFINER so policies on pb_circle_members can use it without recursing.
create or replace function public.pb_is_circle_member(cid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.pb_circle_members m where m.circle_id = cid and m.user_id = auth.uid());
$$;

-- ---------------------------------------------------------------- Row Level Security
alter table public.pb_profiles         enable row level security;
alter table public.pb_purchases        enable row level security;
alter table public.pb_activation_codes enable row level security;
alter table public.pb_waitlist         enable row level security;
alter table public.pb_goals            enable row level security;
alter table public.pb_goal_values      enable row level security;
alter table public.pb_habits           enable row level security;
alter table public.pb_habit_logs       enable row level security;
alter table public.pb_checkins         enable row level security;
alter table public.pb_checkin_moves    enable row level security;
alter table public.pb_reminder_log     enable row level security;
alter table public.pb_rate_events      enable row level security;
alter table public.pb_circles          enable row level security;
alter table public.pb_circle_members   enable row level security;
alter table public.pb_circle_comments  enable row level security;
alter table public.pb_nudges           enable row level security;
-- pb_purchases, pb_activation_codes, pb_waitlist, pb_reminder_log, pb_rate_events: no policies on purpose.

-- profiles: your own row only
drop policy if exists pb_profiles_select on public.pb_profiles;
create policy pb_profiles_select on public.pb_profiles for select using (id = auth.uid());
drop policy if exists pb_profiles_insert on public.pb_profiles;
create policy pb_profiles_insert on public.pb_profiles for insert with check (id = auth.uid());
drop policy if exists pb_profiles_update on public.pb_profiles;
create policy pb_profiles_update on public.pb_profiles for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists pb_profiles_delete on public.pb_profiles;
create policy pb_profiles_delete on public.pb_profiles for delete using (id = auth.uid());

-- direct user_id tables: goals, habits, checkins
drop policy if exists pb_goals_all on public.pb_goals;
create policy pb_goals_all on public.pb_goals for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists pb_checkins_all on public.pb_checkins;
create policy pb_checkins_all on public.pb_checkins for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- habits: yours, and any linked goal must also be yours
drop policy if exists pb_habits_all on public.pb_habits;
create policy pb_habits_all on public.pb_habits for all
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (goal_id is null or exists (select 1 from public.pb_goals g where g.id = goal_id and g.user_id = auth.uid()))
  );

-- child tables: reachable only through a parent you own (checked on read AND write)
drop policy if exists pb_goal_values_all on public.pb_goal_values;
create policy pb_goal_values_all on public.pb_goal_values for all
  using (exists (select 1 from public.pb_goals g where g.id = goal_id and g.user_id = auth.uid()))
  with check (exists (select 1 from public.pb_goals g where g.id = goal_id and g.user_id = auth.uid()));

drop policy if exists pb_habit_logs_all on public.pb_habit_logs;
create policy pb_habit_logs_all on public.pb_habit_logs for all
  using (exists (select 1 from public.pb_habits h where h.id = habit_id and h.user_id = auth.uid()))
  with check (exists (select 1 from public.pb_habits h where h.id = habit_id and h.user_id = auth.uid()));

drop policy if exists pb_checkin_moves_all on public.pb_checkin_moves;
create policy pb_checkin_moves_all on public.pb_checkin_moves for all
  using (exists (select 1 from public.pb_checkins c where c.id = checkin_id and c.user_id = auth.uid()))
  with check (
    exists (select 1 from public.pb_checkins c where c.id = checkin_id and c.user_id = auth.uid())
    and exists (select 1 from public.pb_goals g where g.id = goal_id and g.user_id = auth.uid())
  );

-- circles (v2; UI hidden behind CIRCLES_ENABLED)
drop policy if exists pb_circles_select on public.pb_circles;
create policy pb_circles_select on public.pb_circles for select using (owner_id = auth.uid() or public.pb_is_circle_member(id));
drop policy if exists pb_circles_insert on public.pb_circles;
create policy pb_circles_insert on public.pb_circles for insert with check (owner_id = auth.uid());
drop policy if exists pb_circles_update on public.pb_circles;
create policy pb_circles_update on public.pb_circles for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists pb_circles_delete on public.pb_circles;
create policy pb_circles_delete on public.pb_circles for delete using (owner_id = auth.uid());

drop policy if exists pb_circle_members_select on public.pb_circle_members;
create policy pb_circle_members_select on public.pb_circle_members for select using (user_id = auth.uid() or public.pb_is_circle_member(circle_id));
-- Joining happens through a server route (invite-code lookup, service role) in v2; members may only edit/leave themselves.
drop policy if exists pb_circle_members_update on public.pb_circle_members;
create policy pb_circle_members_update on public.pb_circle_members for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists pb_circle_members_delete on public.pb_circle_members;
create policy pb_circle_members_delete on public.pb_circle_members for delete using (user_id = auth.uid());

drop policy if exists pb_circle_comments_select on public.pb_circle_comments;
create policy pb_circle_comments_select on public.pb_circle_comments for select using (public.pb_is_circle_member(circle_id));
drop policy if exists pb_circle_comments_insert on public.pb_circle_comments;
create policy pb_circle_comments_insert on public.pb_circle_comments for insert with check (author_id = auth.uid() and public.pb_is_circle_member(circle_id));
drop policy if exists pb_circle_comments_delete on public.pb_circle_comments;
create policy pb_circle_comments_delete on public.pb_circle_comments for delete using (author_id = auth.uid());

drop policy if exists pb_nudges_select on public.pb_nudges;
create policy pb_nudges_select on public.pb_nudges for select using (from_user = auth.uid() or to_user = auth.uid());
drop policy if exists pb_nudges_insert on public.pb_nudges;
create policy pb_nudges_insert on public.pb_nudges for insert with check (from_user = auth.uid() and public.pb_is_circle_member(circle_id));

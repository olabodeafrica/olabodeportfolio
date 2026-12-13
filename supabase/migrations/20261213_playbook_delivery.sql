-- 2027 Life Playbook: sale details, sync log and stamped-download log.
-- Run once in the Supabase SQL editor (after 20261210_playbook_2027.sql). Safe to re-run.

alter table public.pb_purchases add column if not exists product  text;
alter table public.pb_purchases add column if not exists amount   numeric;
alter table public.pb_purchases add column if not exists currency text;

-- One row per incoming sale notification or CSV import. Server-only (no policies): emails are stored masked.
create table if not exists public.pb_sync_log (
  id          bigint generated always as identity primary key,
  source      text not null check (source in ('webhook', 'csv')),
  status      text not null check (status in ('ok', 'ignored', 'failed')),
  detail      text,
  created_at  timestamptz not null default now()
);
create index if not exists pb_sync_log_created_idx on public.pb_sync_log (created_at desc);
alter table public.pb_sync_log enable row level security;

-- Every personal copy handed out. copy_id is the fingerprint printed on the stamped pages.
create table if not exists public.pb_download_log (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  purchase_id     uuid references public.pb_purchases(id) on delete set null,
  master_version  text not null,
  copy_id         text not null,
  created_at      timestamptz not null default now()
);
create index if not exists pb_download_log_user_idx on public.pb_download_log (user_id, created_at desc);
alter table public.pb_download_log enable row level security;
drop policy if exists pb_download_log_select on public.pb_download_log;
create policy pb_download_log_select on public.pb_download_log for select using (user_id = auth.uid());
-- inserts happen server-side with the service role only.

-- Create medicine reminders and logs tables with RLS and triggers
-- Ensure required extension for gen_random_uuid
create extension if not exists pgcrypto;

-- Helper function to auto-update updated_at columns
create or replace function public.update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql set search_path = public;

-- Medicine Reminders table
create table if not exists public.medicine_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  medicine_name text not null,
  dosage text not null,
  frequency text not null,
  times text[] not null,
  start_date date not null,
  end_date date,
  notes text,
  status text not null default 'active',
  next_reminder timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.medicine_reminders enable row level security;

-- Policies for medicine_reminders
create policy if not exists "Users can view their own medicine reminders"
  on public.medicine_reminders
  for select
  using (auth.uid() = user_id);

create policy if not exists "Users can insert their own medicine reminders"
  on public.medicine_reminders
  for insert
  with check (auth.uid() = user_id);

create policy if not exists "Users can update their own medicine reminders"
  on public.medicine_reminders
  for update
  using (auth.uid() = user_id);

create policy if not exists "Users can delete their own medicine reminders"
  on public.medicine_reminders
  for delete
  using (auth.uid() = user_id);

create index if not exists idx_medicine_reminders_user_id on public.medicine_reminders(user_id);
create index if not exists idx_medicine_reminders_next_reminder on public.medicine_reminders(next_reminder);

-- Trigger to auto-update updated_at on medicine_reminders
create or replace trigger trg_medicine_reminders_updated_at
before update on public.medicine_reminders
for each row execute function public.update_updated_at_column();

-- Medicine Logs table
create table if not exists public.medicine_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_id uuid not null references public.medicine_reminders(id) on delete cascade,
  taken_at timestamptz not null,
  status text not null,
  notes text,
  created_at timestamptz not null default now()
);

alter table public.medicine_logs enable row level security;

-- Policies for medicine_logs
create policy if not exists "Users can view their own medicine logs"
  on public.medicine_logs
  for select
  using (auth.uid() = user_id);

create policy if not exists "Users can insert their own medicine logs"
  on public.medicine_logs
  for insert
  with check (auth.uid() = user_id);

create policy if not exists "Users can update their own medicine logs"
  on public.medicine_logs
  for update
  using (auth.uid() = user_id);

create policy if not exists "Users can delete their own medicine logs"
  on public.medicine_logs
  for delete
  using (auth.uid() = user_id);

create index if not exists idx_medicine_logs_user_id on public.medicine_logs(user_id);
create index if not exists idx_medicine_logs_reminder_id on public.medicine_logs(reminder_id);
create index if not exists idx_medicine_logs_taken_at on public.medicine_logs(taken_at);
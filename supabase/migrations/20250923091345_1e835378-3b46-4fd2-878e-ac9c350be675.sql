-- Create medicine reminders and logs tables with RLS and triggers  
-- Medicine Reminders table
create table if not exists public.medicine_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  medicine_name text not null,
  dosage text not null,
  frequency text not null default 'daily',
  times text[] not null default ARRAY['08:00'],
  start_date date not null default CURRENT_DATE,
  end_date date,
  notes text,
  status text not null default 'active',
  next_reminder timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.medicine_reminders enable row level security;

-- Policies for medicine_reminders
create policy "Users can manage their medicine reminders"
  on public.medicine_reminders
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_medicine_reminders_user_id on public.medicine_reminders(user_id);
create index if not exists idx_medicine_reminders_next_reminder on public.medicine_reminders(next_reminder);

-- Medicine Logs table
create table if not exists public.medicine_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_id uuid not null references public.medicine_reminders(id) on delete cascade,
  taken_at timestamptz not null,
  status text not null default 'taken',
  notes text,
  created_at timestamptz not null default now()
);

alter table public.medicine_logs enable row level security;

-- Policies for medicine_logs
create policy "Users can manage their medicine logs"
  on public.medicine_logs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists idx_medicine_logs_user_id on public.medicine_logs(user_id);
create index if not exists idx_medicine_logs_reminder_id on public.medicine_logs(reminder_id);
create index if not exists idx_medicine_logs_taken_at on public.medicine_logs(taken_at);
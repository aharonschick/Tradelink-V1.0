-- TradeLink Marketplace Schema

create table if not exists public.worker_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  trade text not null,
  service_area text not null,
  hourly_rate numeric not null default 75,
  years_experience integer not null default 1,
  bio text,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.repair_jobs (
  id uuid primary key default gen_random_uuid(),
  homeowner_id uuid not null references auth.users(id) on delete cascade,
  assigned_worker_id uuid references public.worker_profiles(id),
  title text not null,
  trade text not null,
  service_area text not null,
  description text not null,
  match_mode text not null default 'bidding',
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists public.job_bids (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.repair_jobs(id) on delete cascade,
  worker_id uuid not null references public.worker_profiles(id) on delete cascade,
  amount numeric not null,
  note text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.job_messages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.repair_jobs(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.worker_profiles enable row level security;
alter table public.repair_jobs enable row level security;
alter table public.job_bids enable row level security;
alter table public.job_messages enable row level security;

-- Prevent workers from self-verifying
create or replace function public.prevent_worker_self_verify()
returns trigger as $$
begin
  if new.is_verified is distinct from old.is_verified and auth.role() = 'authenticated' then
    raise exception 'Workers cannot modify their own verification status.';
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_prevent_worker_self_verify on public.worker_profiles;
create trigger trg_prevent_worker_self_verify
before update on public.worker_profiles
for each row execute function public.prevent_worker_self_verify();

-- RLS Policies
create policy "Public can view verified workers"
  on public.worker_profiles for select
  using (is_verified = true or auth.uid() = id);

create policy "Workers can insert own profile"
  on public.worker_profiles for insert
  with check (auth.uid() = id);

create policy "Workers can update own profile"
  on public.worker_profiles for update
  using (auth.uid() = id);

create policy "Public can view open repair jobs"
  on public.repair_jobs for select
  using (status = 'open' or auth.uid() = homeowner_id or auth.uid() = assigned_worker_id);

create policy "Homeowners can create jobs"
  on public.repair_jobs for insert
  with check (auth.uid() = homeowner_id);

create policy "Verified workers in trade can bid on open jobs"
  on public.job_bids for insert
  with check (
    exists (
      select 1 from public.worker_profiles wp
      join public.repair_jobs rj on rj.id = job_id
      where wp.id = auth.uid()
        and wp.is_verified = true
        and lower(wp.trade) = lower(rj.trade)
        and rj.status = 'open'
    )
  );

create policy "Job participants can view bids"
  on public.job_bids for select
  using (
    auth.uid() = worker_id or
    exists (
      select 1 from public.repair_jobs rj
      where rj.id = job_id and rj.homeowner_id = auth.uid()
    )
  );

create policy "Assigned participants can read messages"
  on public.job_messages for select
  using (
    exists (
      select 1 from public.repair_jobs rj
      where rj.id = job_id
        and (rj.homeowner_id = auth.uid() or rj.assigned_worker_id = auth.uid())
    )
  );

create policy "Assigned participants can send messages"
  on public.job_messages for insert
  with check (
    auth.uid() = sender_id and
    exists (
      select 1 from public.repair_jobs rj
      where rj.id = job_id
        and (rj.homeowner_id = auth.uid() or rj.assigned_worker_id = auth.uid())
    )
  );

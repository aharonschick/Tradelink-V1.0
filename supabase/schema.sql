-- TradeLink Marketplace Schema
-- Safe to re-run: every statement is idempotent.

-- =========================================================
-- Tables
-- =========================================================

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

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

alter table public.worker_profiles add column if not exists age integer;
alter table public.worker_profiles add column if not exists phone text;
alter table public.worker_profiles add column if not exists languages text;
alter table public.worker_profiles add column if not exists trade_rates jsonb not null default '[]'::jsonb;
alter table public.worker_profiles add column if not exists id_document_url text;
alter table public.worker_profiles add column if not exists selfie_url text;
alter table public.worker_profiles add column if not exists avatar_url text;
alter table public.worker_profiles add column if not exists average_rating numeric not null default 0;
alter table public.worker_profiles add column if not exists review_count integer not null default 0;

create table if not exists public.repair_jobs (
  id uuid primary key default gen_random_uuid(),
  homeowner_id uuid not null references auth.users(id) on delete cascade,
  assigned_worker_id uuid references public.worker_profiles(id) on delete set null,
  title text not null,
  trade text not null,
  service_area text not null,
  description text not null,
  match_mode text not null default 'bidding',
  status text not null default 'open',
  created_at timestamptz not null default now()
);

alter table public.repair_jobs add column if not exists urgency text;
alter table public.repair_jobs add column if not exists preferred_time text;
alter table public.repair_jobs add column if not exists property_type text;
alter table public.repair_jobs add column if not exists materials_provided text;
alter table public.repair_jobs add column if not exists scheduled_date date;

-- Deleting a worker account should unassign their jobs instead of failing.
alter table public.repair_jobs drop constraint if exists repair_jobs_assigned_worker_id_fkey;
alter table public.repair_jobs
  add constraint repair_jobs_assigned_worker_id_fkey
  foreign key (assigned_worker_id) references public.worker_profiles(id) on delete set null;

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

-- Each pro has a private chat with the homeowner: worker_id identifies the pro's thread.
alter table public.job_messages
  add column if not exists worker_id uuid references public.worker_profiles(id) on delete cascade;
update public.job_messages m set worker_id = m.sender_id
  where m.worker_id is null and exists (select 1 from public.worker_profiles wp where wp.id = m.sender_id);
update public.job_messages m set worker_id = rj.assigned_worker_id
  from public.repair_jobs rj
  where m.worker_id is null and rj.id = m.job_id and rj.assigned_worker_id is not null;
create index if not exists job_messages_job_worker_idx on public.job_messages (job_id, worker_id, created_at);

create table if not exists public.job_reviews (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.repair_jobs(id) on delete cascade,
  worker_id uuid not null references public.worker_profiles(id) on delete cascade,
  homeowner_id uuid not null references auth.users(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- Exact job address, kept out of repair_jobs because open jobs are visible to every pro.
create table if not exists public.job_addresses (
  job_id uuid primary key references public.repair_jobs(id) on delete cascade,
  street text not null,
  city text not null,
  zip text,
  created_at timestamptz not null default now()
);

-- Homeowner phone numbers live only in their profile and are never shown to pros.
alter table public.job_addresses drop column if exists phone;

alter table public.admin_users enable row level security;
alter table public.worker_profiles enable row level security;
alter table public.repair_jobs enable row level security;
alter table public.job_bids enable row level security;
alter table public.job_messages enable row level security;
alter table public.job_reviews enable row level security;
alter table public.job_addresses enable row level security;

-- =========================================================
-- Helper functions
-- =========================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- Homeowner, assigned worker, or a worker who has bid on the job.
create or replace function public.is_job_participant(target_job_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.repair_jobs rj
    where rj.id = target_job_id
      and (rj.homeowner_id = auth.uid() or rj.assigned_worker_id = auth.uid())
  ) or exists (
    select 1 from public.job_bids jb
    where jb.job_id = target_job_id and jb.worker_id = auth.uid()
  );
$$;

-- Only admins (or the service role) can change verification status and ratings.
-- Non-admin changes are ignored rather than rejected so workers can re-save their profile.
-- Ratings are also writable by refresh_worker_rating(), which sets tradelink.rating_refresh.
create or replace function public.prevent_worker_self_verify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() = 'authenticated' and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.is_verified := false;
      new.average_rating := 0;
      new.review_count := 0;
    else
      new.is_verified := old.is_verified;
      if coalesce(current_setting('tradelink.rating_refresh', true), '') <> 'on' then
        new.average_rating := old.average_rating;
        new.review_count := old.review_count;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_worker_self_verify on public.worker_profiles;
create trigger trg_prevent_worker_self_verify
before insert or update on public.worker_profiles
for each row execute function public.prevent_worker_self_verify();

-- Keep worker_profiles.average_rating / review_count in sync with job_reviews.
create or replace function public.refresh_worker_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
begin
  perform set_config('tradelink.rating_refresh', 'on', true);
  for target in
    select distinct w from unnest(array[
      case when tg_op <> 'INSERT' then old.worker_id end,
      case when tg_op <> 'DELETE' then new.worker_id end
    ]) as w
    where w is not null
  loop
    update public.worker_profiles wp
    set average_rating = coalesce(r.avg_rating, 0),
        review_count = r.cnt
    from (
      select round(avg(rating)::numeric, 2) as avg_rating, count(*)::integer as cnt
      from public.job_reviews
      where worker_id = target
    ) r
    where wp.id = target;
  end loop;
  perform set_config('tradelink.rating_refresh', 'off', true);
  return null;
end;
$$;

-- An older duplicate of the trigger below; refresh_worker_rating() is the one to keep.
drop trigger if exists trg_update_worker_rating on public.job_reviews;
drop function if exists public.update_worker_rating_stats();

drop trigger if exists trg_refresh_worker_rating on public.job_reviews;
create trigger trg_refresh_worker_rating
after insert or update or delete on public.job_reviews
for each row execute function public.refresh_worker_rating();

-- Backfill ratings for reviews that existed before the trigger.
update public.worker_profiles wp
set average_rating = coalesce(r.avg_rating, 0),
    review_count = coalesce(r.cnt, 0)
from (
  select wp2.id, round(avg(jr.rating)::numeric, 2) as avg_rating, count(jr.id)::integer as cnt
  from public.worker_profiles wp2
  left join public.job_reviews jr on jr.worker_id = wp2.id
  group by wp2.id
) r
where wp.id = r.id
  and (wp.average_rating is distinct from coalesce(r.avg_rating, 0)
       or wp.review_count is distinct from coalesce(r.cnt, 0));

-- =========================================================
-- RLS Policies
-- =========================================================

-- admin_users
drop policy if exists "Users can check own admin status" on public.admin_users;
create policy "Users can check own admin status"
  on public.admin_users for select
  using (auth.uid() = user_id);

-- worker_profiles
drop policy if exists "Public can view verified workers" on public.worker_profiles;
create policy "Public can view verified workers"
  on public.worker_profiles for select
  using (is_verified = true or auth.uid() = id or public.is_admin());

drop policy if exists "Workers can insert own profile" on public.worker_profiles;
create policy "Workers can insert own profile"
  on public.worker_profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Workers can update own profile" on public.worker_profiles;
create policy "Workers can update own profile"
  on public.worker_profiles for update
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

drop policy if exists "Admins can delete worker profiles" on public.worker_profiles;
create policy "Admins can delete worker profiles"
  on public.worker_profiles for delete
  using (public.is_admin());

-- repair_jobs
drop policy if exists "Public can view open repair jobs" on public.repair_jobs;
create policy "Public can view open repair jobs"
  on public.repair_jobs for select
  using (
    status = 'open'
    or auth.uid() = homeowner_id
    or auth.uid() = assigned_worker_id
    or public.is_admin()
  );

drop policy if exists "Homeowners can create jobs" on public.repair_jobs;
create policy "Homeowners can create jobs"
  on public.repair_jobs for insert
  with check (auth.uid() = homeowner_id);

drop policy if exists "Homeowners can update own jobs" on public.repair_jobs;
create policy "Homeowners can update own jobs"
  on public.repair_jobs for update
  using (auth.uid() = homeowner_id or public.is_admin())
  with check (auth.uid() = homeowner_id or public.is_admin());

drop policy if exists "Homeowners can delete own jobs" on public.repair_jobs;
create policy "Homeowners can delete own jobs"
  on public.repair_jobs for delete
  using (auth.uid() = homeowner_id or public.is_admin());

-- job_bids
drop policy if exists "Verified workers in trade can bid on open jobs" on public.job_bids;
create policy "Verified workers in trade can bid on open jobs"
  on public.job_bids for insert
  with check (
    worker_id = auth.uid() and
    exists (
      select 1 from public.worker_profiles wp
      join public.repair_jobs rj on rj.id = job_id
      where wp.id = auth.uid()
        and wp.is_verified = true
        and lower(wp.trade) = lower(rj.trade)
        and rj.status = 'open'
    )
  );

drop policy if exists "Job participants can view bids" on public.job_bids;
create policy "Job participants can view bids"
  on public.job_bids for select
  using (
    auth.uid() = worker_id or
    public.is_admin() or
    exists (
      select 1 from public.repair_jobs rj
      where rj.id = job_id and rj.homeowner_id = auth.uid()
    )
  );

drop policy if exists "Homeowners can accept or decline bids" on public.job_bids;
create policy "Homeowners can accept or decline bids"
  on public.job_bids for update
  using (
    public.is_admin() or
    exists (
      select 1 from public.repair_jobs rj
      where rj.id = job_id and rj.homeowner_id = auth.uid()
    )
  );

-- job_messages
drop policy if exists "Assigned participants can read messages" on public.job_messages;
drop policy if exists "Participants can read job_messages" on public.job_messages;
drop policy if exists "Participants can send job_messages" on public.job_messages;
drop policy if exists "Job participants can read messages" on public.job_messages;
drop policy if exists "Homeowner and that pro can read their chat" on public.job_messages;
create policy "Homeowner and that pro can read their chat"
  on public.job_messages for select
  using (
    public.is_admin() or
    auth.uid() = worker_id or
    exists (
      select 1 from public.repair_jobs rj
      where rj.id = job_id and rj.homeowner_id = auth.uid()
    )
  );

drop policy if exists "Assigned participants can send messages" on public.job_messages;
drop policy if exists "Job participants can send messages" on public.job_messages;
drop policy if exists "Homeowner and that pro can send in their chat" on public.job_messages;
create policy "Homeowner and that pro can send in their chat"
  on public.job_messages for insert
  with check (
    auth.uid() = sender_id and
    worker_id is not null and
    exists (
      select 1 from public.repair_jobs rj
      where rj.id = job_id
        and (rj.homeowner_id = auth.uid() or job_messages.worker_id = auth.uid())
        and (
          rj.assigned_worker_id = job_messages.worker_id or
          exists (
            select 1 from public.job_bids jb
            where jb.job_id = rj.id and jb.worker_id = job_messages.worker_id
          )
        )
    )
  );

-- job_reviews
drop policy if exists "Anyone can read reviews" on public.job_reviews;
create policy "Anyone can read reviews"
  on public.job_reviews for select
  using (true);

drop policy if exists "Homeowners can review their assigned worker" on public.job_reviews;
create policy "Homeowners can review their assigned worker"
  on public.job_reviews for insert
  with check (
    auth.uid() = homeowner_id and
    exists (
      select 1 from public.repair_jobs rj
      where rj.id = job_id
        and rj.homeowner_id = auth.uid()
        and rj.assigned_worker_id = worker_id
    )
  );

-- job_addresses: only the homeowner and the hired pro can see the exact address
drop policy if exists "Homeowner and hired pro can view job address" on public.job_addresses;
create policy "Homeowner and hired pro can view job address"
  on public.job_addresses for select
  using (
    public.is_admin() or exists (
      select 1 from public.repair_jobs rj
      where rj.id = job_id
        and (rj.homeowner_id = auth.uid() or rj.assigned_worker_id = auth.uid())
    )
  );

drop policy if exists "Homeowners manage own job address" on public.job_addresses;
create policy "Homeowners manage own job address"
  on public.job_addresses for all
  using (exists (select 1 from public.repair_jobs rj where rj.id = job_id and rj.homeowner_id = auth.uid()))
  with check (exists (select 1 from public.repair_jobs rj where rj.id = job_id and rj.homeowner_id = auth.uid()));

-- =========================================================
-- RPC functions
-- =========================================================

create or replace function public.admin_list_users()
returns table (
  id uuid,
  email text,
  full_name text,
  role text,
  phone text,
  service_area text,
  is_verified boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;

  return query
  select
    u.id,
    u.email::text,
    coalesce(wp.full_name, u.raw_user_meta_data->>'full_name', '')::text,
    case
      when au.user_id is not null then 'admin'
      when wp.id is not null then 'pro'
      else 'homeowner'
    end::text,
    coalesce(wp.phone, u.raw_user_meta_data->>'phone', '')::text,
    coalesce(wp.service_area, u.raw_user_meta_data->>'service_area', '')::text,
    coalesce(wp.is_verified, false),
    u.created_at
  from auth.users u
  left join public.worker_profiles wp on wp.id = u.id
  left join public.admin_users au on au.user_id = u.id
  order by u.created_at desc;
end;
$$;

create or replace function public.admin_delete_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.';
  end if;
  if exists (select 1 from public.admin_users where user_id = target_user_id) then
    raise exception 'Admin accounts cannot be deleted here.';
  end if;
  delete from auth.users where id = target_user_id;
end;
$$;

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in.';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.admin_list_users() from public, anon;
revoke execute on function public.admin_delete_user(uuid) from public, anon;
revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_delete_user(uuid) to authenticated;
grant execute on function public.delete_own_account() to authenticated;

-- =========================================================
-- Storage
-- Files are stored under "<user id>/..." in each bucket.
-- =========================================================

insert into storage.buckets (id, name, public)
values ('worker-verification', 'worker-verification', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('worker-avatars', 'worker-avatars', true)
on conflict (id) do nothing;

drop policy if exists "Workers manage own verification docs" on storage.objects;
create policy "Workers manage own verification docs"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'worker-verification' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'worker-verification' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Admins can view verification docs" on storage.objects;
create policy "Admins can view verification docs"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'worker-verification' and public.is_admin());

drop policy if exists "Workers manage own avatars" on storage.objects;
create policy "Workers manage own avatars"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'worker-avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'worker-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- =========================================================
-- Make yourself an admin (run once, with your own email):
--   insert into public.admin_users (user_id)
--   select id from auth.users where email = 'you@example.com';
-- =========================================================

-- =========================================================
-- Job photos and chat photos (private bucket "job-photos")
--   "<job id>/<file>"                  job photos: visible to anyone who can see the job
--   "<job id>/chat/<pro id>/<file>"    chat photos: only the homeowner and that pro
-- =========================================================
alter table public.repair_jobs add column if not exists photos text[] not null default '{}';
alter table public.job_messages add column if not exists image_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('job-photos', 'job-photos', false, 10485760, array['image/*'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone who can see the job can view its photos" on storage.objects;
create policy "Anyone who can see the job can view its photos"
  on storage.objects for select
  using (
    bucket_id = 'job-photos'
    and array_length(storage.foldername(name), 1) = 1
    and exists (
      select 1 from public.repair_jobs rj
      where rj.id::text = (storage.foldername(name))[1]
    )
  );

drop policy if exists "Homeowners manage their job photos" on storage.objects;
create policy "Homeowners manage their job photos"
  on storage.objects for all
  using (
    bucket_id = 'job-photos'
    and array_length(storage.foldername(name), 1) = 1
    and exists (
      select 1 from public.repair_jobs rj
      where rj.id::text = (storage.foldername(name))[1] and rj.homeowner_id = auth.uid()
    )
  )
  with check (
    bucket_id = 'job-photos'
    and array_length(storage.foldername(name), 1) = 1
    and exists (
      select 1 from public.repair_jobs rj
      where rj.id::text = (storage.foldername(name))[1] and rj.homeowner_id = auth.uid()
    )
  );

drop policy if exists "Homeowner and that pro can view chat photos" on storage.objects;
create policy "Homeowner and that pro can view chat photos"
  on storage.objects for select
  using (
    bucket_id = 'job-photos'
    and (storage.foldername(name))[2] = 'chat'
    and (
      public.is_admin()
      or (storage.foldername(name))[3] = auth.uid()::text
      or exists (
        select 1 from public.repair_jobs rj
        where rj.id::text = (storage.foldername(name))[1] and rj.homeowner_id = auth.uid()
      )
    )
  );

drop policy if exists "Homeowner and that pro can send chat photos" on storage.objects;
create policy "Homeowner and that pro can send chat photos"
  on storage.objects for insert
  with check (
    bucket_id = 'job-photos'
    and (storage.foldername(name))[2] = 'chat'
    and array_length(storage.foldername(name), 1) = 3
    and exists (
      select 1 from public.repair_jobs rj
      where rj.id::text = (storage.foldername(name))[1]
        and (rj.homeowner_id = auth.uid() or (storage.foldername(name))[3] = auth.uid()::text)
        and (
          rj.assigned_worker_id::text = (storage.foldername(name))[3]
          or exists (
            select 1 from public.job_bids jb
            where jb.job_id = rj.id and jb.worker_id::text = (storage.foldername(name))[3]
          )
        )
    )
  );

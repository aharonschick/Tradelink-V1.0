# TradeLink

TradeLink helps homeowners post repair jobs and connect with skilled local workers. Homeowners can choose an approved worker, ask TradeLink to match by trade and service area (prioritizing either experience or hourly rate), or invite workers to bid. Matched jobs have a private in-app message thread.

## Run locally

1. Install Node.js 20.9 or later.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from your Supabase project.
4. Run `supabase/schema.sql` once in the Supabase SQL Editor.
5. In Supabase Authentication settings, enable email/password sign-in. If email confirmation is on, users must confirm their email before logging in.
6. Start the app with `npm run dev`.

Without Supabase credentials, the home page and worker directory show clearly labeled preview content. Posting repair jobs, worker profiles, messages, and bids requires a configured Supabase project and schema.

## Bob, the repair-scope assistant

The homeowner job form includes Bob, an AI helper that suggests a likely work scope, follow-up questions, and a broad, non-binding estimate. Bob's response is editable before it is added to a job post. AI estimates are planning guidance, not a contractor quote or an on-site diagnosis.

Bob is intentionally inactive until a server-side API key is configured. Add `OPENAI_API_KEY` to `.env.local`; the optional `OPENAI_MODEL` defaults to `gpt-4o-mini`. The key is used only by the server route and must never use a `NEXT_PUBLIC_` prefix. The route requires a signed-in Supabase user. For production, add provider-appropriate rate limits and usage monitoring before enabling paid model access.

## Worker verification

New worker profiles are unverified and do not appear in the public directory or qualify for auto-matching or bids. After reviewing a worker, a platform operator can approve their profile in the Supabase SQL Editor:

```sql
update public.worker_profiles
set is_verified = true
where id = 'worker-auth-user-uuid';
```

The worker's UUID is available from the `worker_profiles.id` column. A database trigger prevents workers from changing their own verification status.

## Privacy and marketplace rules

- Public repair listings contain a general service area only; homeowners are prompted not to enter a street address.
- Job photos are public because they appear on public repair listings. Uploads are restricted to the signed-in homeowner's storage folder and images are limited to 5 MB.
- Private job messages can only be read or sent by the homeowner and the worker assigned to that job.
- Workers can only bid on open jobs in their verified trade. Homeowners accept bids through a database function that assigns the worker and closes the remaining bids atomically.
- All public data access is governed by Supabase row-level security. Never put a Supabase service-role key in this app; only the public anon key belongs in the environment variables.

## Stack

- Next.js App Router and React
- Tailwind CSS
- Supabase Auth, Postgres, row-level security, and Storage

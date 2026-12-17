# TradeLink

TradeLink helps homeowners post repair jobs and connect with skilled local workers. Homeowners can choose an approved worker, ask TradeLink to match by trade and service area (prioritizing either experience or hourly rate), or invite workers to bid. Matched jobs have a private in-app message thread.

## Run locally

1. Install Node.js 20.9 or later.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from your Supabase project.
4. Run `supabase/schema.sql` once in the Supabase SQL Editor.
5. In Supabase Authentication settings, enable email/password sign-in. If email confirmation is on, users must confirm their email before logging in.
6. To make yourself an admin, sign up, then run the `insert into public.admin_users ...` snippet at the bottom of `supabase/schema.sql` with your email.
7. Optional: set `OPENAI_API_KEY` to enable the Bob scope assistant (signed-in users only).
8. Start the app with `npm run dev`.

`supabase/schema.sql` is safe to re-run, so re-run it after pulling schema changes.

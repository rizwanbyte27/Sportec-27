-- Sportec 2027: READ-ONLY policy audit (S3, S7)
-- Run in the Supabase SQL Editor. Every statement is a SELECT; nothing is changed.
--
-- Why this matters: Postgres permissive RLS policies are combined with OR.
-- If ANY policy on a table allows an action for a role, that action is allowed,
-- even if a newer migration added a stricter one. So we must read ALL live
-- policies, not just the ones in supabase/migrations.

-- 1) Is RLS switched on for every table? (rls_enabled must be true everywhere)
select c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by c.relname;

-- 2) Every policy on the Sportec tables.
--    Look for: roles containing 'anon' or 'public' on write commands,
--    cmd = 'ALL' policies, and qual/with_check that are just 'true'.
select tablename,
       policyname,
       permissive,
       roles,
       cmd,
       qual       as using_expression,
       with_check as with_check_expression
from pg_policies
where schemaname = 'public'
  and tablename in (
    'athlete_profiles', 'players', 'player_stats', 'teams', 'sports',
    'college_admins', 'sport_admins', 'sportec_results'
  )
order by tablename, cmd, policyname;

-- 3) Red flags: write policies reachable by anon/public, or with no real check.
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
  and (
    roles && array['anon', 'public']::name[]
    or coalesce(qual, '') in ('true', '(true)')
    or coalesce(with_check, '') in ('true', '(true)')
  )
order by tablename, cmd;

-- 4) Table privileges granted to anon / authenticated (RLS is the real gate,
--    but unexpected TRUNCATE/DELETE grants are worth knowing about).
select table_name, grantee, string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated')
group by table_name, grantee
order by table_name, grantee;

-- 5) Who currently has admin rights? (user ids only; review that these are expected)
select 'college_admin' as role, user_id, created_at from public.college_admins
union all
select 'sport_admin:' || sport_id::text, user_id, created_at from public.sport_admins
order by 1, 3;

-- 6) Auth users that are NOT admins. If sign-up is open, strangers show up here.
--    These accounts must have zero write access (they are blocked only by RLS).
select u.id, u.email, u.created_at, u.last_sign_in_at
from auth.users u
where not exists (select 1 from public.college_admins a where a.user_id = u.id)
  and not exists (select 1 from public.sport_admins s where s.user_id = u.id)
order by u.created_at desc;

-- ---------------------------------------------------------------------------
-- DASHBOARD CHECKLIST (cannot be done in SQL)
-- [ ] Authentication > Sign In / Providers > "Allow new users to sign up" = OFF
--     (admins are created with Invite user, which still works when sign-up is off)
-- [ ] Authentication > Providers > Email > "Confirm email" = ON
-- [ ] Authentication > URL Configuration: Site URL = your Vercel URL;
--     Redirect URLs include https://<your-domain>/admin and http://localhost:3000/admin
-- [ ] Settings > API: only the publishable key is used by the app; the
--     service_role / secret key is NOT in any NEXT_PUBLIC_* variable or in git
-- [ ] Manual RLS test (see verification checklist): a signed-in user who is in
--     neither admin table must get 0 rows changed on every write
-- ---------------------------------------------------------------------------

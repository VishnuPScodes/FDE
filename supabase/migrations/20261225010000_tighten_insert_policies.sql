-- These policies were meant for the service role, but named no role, so they applied to
-- everyone: anyone holding the public key could add rows for a user id they knew.
-- The service role bypasses row level security, and profiles are created by the
-- SECURITY DEFINER trigger on auth.users, so nothing needs them.
DROP POLICY IF EXISTS "Service role can insert profiles" ON public.profiles;
DROP POLICY IF EXISTS "Service role can insert login events" ON public.login_events;
DROP POLICY IF EXISTS "Service role can manage devices" ON public.devices;
DROP POLICY IF EXISTS "Service role can insert consents" ON public.consents;
DROP POLICY IF EXISTS "Service role can insert realworld runs" ON public.realworld_runs;

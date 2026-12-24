-- Levels per day the learner is aiming for. NULL means they have not chosen one.
-- Learners change it themselves through the "Users can update own profile" policy.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS daily_goal smallint;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_daily_goal_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_daily_goal_check CHECK (daily_goal IN (1, 2, 3, 5));

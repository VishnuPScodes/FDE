-- The learner's answer to each topic's "Have you used X before?" question,
-- e.g. {"docker-basics": "never"}. Changed by the learner through the
-- "Users can update own profile" policy.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS topic_starts jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_topic_starts_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_topic_starts_check
  CHECK (jsonb_typeof(topic_starts) = 'object' AND length(topic_starts::text) < 8192);

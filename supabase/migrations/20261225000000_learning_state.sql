-- Daily review schedule, finished checkpoints and minutes per local day, e.g.
-- {"days": {"2026-12-25": 3}, "reviews": {"w01-printing-1": {"box": 1, "due": "2026-12-26"}},
--  "checkpoints": {"p3-w11-rag-001": ["Split the page"]}}.
-- Changed by the learner through the "Users can update own profile" policy.
-- The limit leaves room for well over ten years of daily use.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS learning_state jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_learning_state_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_learning_state_check
  CHECK (jsonb_typeof(learning_state) = 'object' AND length(learning_state::text) < 262144);

-- Human checkpoint B: the founder's decision on each reviewer's sharpest objection
-- (accept / dispute with rebuttal / already addressed), saved before synthesis runs.
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS human_review_json jsonb;

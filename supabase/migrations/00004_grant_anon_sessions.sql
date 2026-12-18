-- Newer Supabase projects no longer auto-grant table privileges to the anon
-- role. The app has no login, so grant exactly what the RLS policies in
-- 00001 allow (select/insert/update; no delete).
GRANT SELECT, INSERT, UPDATE ON public.sessions TO anon;

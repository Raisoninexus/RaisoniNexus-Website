-- Raisoni Nexus 2.0 — additive feature migration.
--
-- SAFETY: this file only CREATEs new objects and ADDs one column with a default.
-- It never drops, truncates, or rewrites existing tables, rows, or policies.
-- It is idempotent: running it twice is harmless.
--
-- Depends on: 202610270001_admin_access_roles.sql (admin_role(), can_manage_content(),
-- can_support_students(), can_view_admin_data()) and 202612070003_platform_features.sql
-- (resource_views, admin_audit_logs, platform_settings, record_admin_audit()).

-- ---------------------------------------------------------------------------
-- 1. Account activation flag (existing students keep working: default TRUE)
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- Students must not be able to flip their own flag. Column-level UPDATE grants
-- on profiles are already limited to (name, branch_id, semester_id, avatar_url).
-- Deactivation therefore only happens through the SECURITY DEFINER function below.
CREATE OR REPLACE FUNCTION public.admin_set_student_active(p_user UUID, p_active BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.can_support_students() THEN
    RAISE EXCEPTION 'Student support access required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_user AND role = 'student') THEN
    RAISE EXCEPTION 'Only student accounts can be activated or deactivated here';
  END IF;
  UPDATE public.profiles SET is_active = p_active WHERE id = p_user;
  INSERT INTO public.admin_audit_logs(actor_id, action, resource_type, resource_id, details)
  VALUES ((SELECT auth.uid()),
          CASE WHEN p_active THEN 'student_activated' ELSE 'student_deactivated' END,
          'profile', p_user::TEXT, '{}'::JSONB);
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_student_active(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_student_active(UUID, BOOLEAN) TO authenticated;

-- Helper used by RLS on write-paths so deactivated students cannot post content.
CREATE OR REPLACE FUNCTION public.is_active_member()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE((SELECT is_active FROM public.profiles WHERE id = (SELECT auth.uid())), FALSE);
$$;
REVOKE ALL ON FUNCTION public.is_active_member() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_member() TO authenticated;

-- Shared trigger: stamp author_name from the real profile so it cannot be spoofed.
CREATE OR REPLACE FUNCTION public.stamp_author_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  SELECT COALESCE(NULLIF(btrim(name), ''), split_part(email, '@', 1), 'Student')
    INTO NEW.author_name
  FROM public.profiles WHERE id = NEW.user_id;
  IF NEW.author_name IS NULL THEN NEW.author_name := 'Student'; END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Events + registrations
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 160),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 4000),
  category TEXT NOT NULL DEFAULT 'Campus' CHECK (category IN ('Workshop','Hackathon','Seminar','Cultural','Sports','Campus','Placement')),
  location TEXT CHECK (location IS NULL OR char_length(location) <= 200),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  registration_open BOOLEAN NOT NULL DEFAULT TRUE,
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at IS NULL OR ends_at >= starts_at)
);
CREATE INDEX IF NOT EXISTS idx_events_starts ON public.events(starts_at);
CREATE INDEX IF NOT EXISTS idx_events_published ON public.events(published, starts_at);

CREATE TABLE IF NOT EXISTS public.event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_event_regs_user ON public.event_registrations(user_id);

-- Public registration counts without exposing who registered.
CREATE OR REPLACE FUNCTION public.event_registration_counts()
RETURNS TABLE(event_id UUID, registrations BIGINT)
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT r.event_id, COUNT(*)::BIGINT
  FROM public.event_registrations r
  JOIN public.events e ON e.id = r.event_id AND e.published = TRUE
  GROUP BY r.event_id;
$$;
REVOKE ALL ON FUNCTION public.event_registration_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.event_registration_counts() TO anon, authenticated;

-- Enforce capacity + open registration at the database, not only in the UI.
CREATE OR REPLACE FUNCTION public.check_event_registration()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE ev public.events%ROWTYPE; taken BIGINT;
BEGIN
  SELECT * INTO ev FROM public.events WHERE id = NEW.event_id FOR UPDATE;
  IF NOT FOUND OR ev.published = FALSE THEN RAISE EXCEPTION 'Event is not available'; END IF;
  IF ev.registration_open = FALSE THEN RAISE EXCEPTION 'Registration is closed for this event'; END IF;
  IF COALESCE(ev.ends_at, ev.starts_at) < NOW() THEN RAISE EXCEPTION 'This event has already ended'; END IF;
  IF ev.capacity IS NOT NULL THEN
    SELECT COUNT(*) INTO taken FROM public.event_registrations WHERE event_id = NEW.event_id;
    IF taken >= ev.capacity THEN RAISE EXCEPTION 'This event is full'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS event_registrations_check ON public.event_registrations;
CREATE TRIGGER event_registrations_check BEFORE INSERT ON public.event_registrations
FOR EACH ROW EXECUTE FUNCTION public.check_event_registration();

DROP TRIGGER IF EXISTS events_set_updated_at ON public.events;
CREATE TRIGGER events_set_updated_at BEFORE UPDATE ON public.events
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Opportunities (internships, hackathons, competitions, career resources)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 160),
  organization TEXT CHECK (organization IS NULL OR char_length(organization) <= 160),
  kind TEXT NOT NULL DEFAULT 'Internship' CHECK (kind IN ('Internship','Hackathon','Competition','Job','Career Resource')),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 4000),
  location TEXT CHECK (location IS NULL OR char_length(location) <= 160),
  mode TEXT CHECK (mode IS NULL OR mode IN ('Remote','On-site','Hybrid')),
  deadline DATE,
  apply_url TEXT CHECK (apply_url IS NULL OR apply_url ~* '^https?://'),
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_opportunities_pub ON public.opportunities(published, deadline);
DROP TRIGGER IF EXISTS opportunities_set_updated_at ON public.opportunities;
CREATE TRIGGER opportunities_set_updated_at BEFORE UPDATE ON public.opportunities
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Student project showcase (moderated: students submit 'pending')
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 3 AND 120),
  summary TEXT NOT NULL CHECK (char_length(btrim(summary)) BETWEEN 10 AND 600),
  tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  repo_url TEXT CHECK (repo_url IS NULL OR repo_url ~* '^https?://'),
  demo_url TEXT CHECK (demo_url IS NULL OR demo_url ~* '^https?://'),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_projects_user ON public.projects(user_id);
DROP TRIGGER IF EXISTS projects_stamp_author ON public.projects;
CREATE TRIGGER projects_stamp_author BEFORE INSERT ON public.projects
FOR EACH ROW EXECUTE FUNCTION public.stamp_author_name();
DROP TRIGGER IF EXISTS projects_set_updated_at ON public.projects;
CREATE TRIGGER projects_set_updated_at BEFORE UPDATE ON public.projects
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.project_likes (
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, user_id)
);

CREATE OR REPLACE FUNCTION public.project_like_counts()
RETURNS TABLE(project_id UUID, likes BIGINT)
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT l.project_id, COUNT(*)::BIGINT
  FROM public.project_likes l
  JOIN public.projects p ON p.id = l.project_id AND p.status = 'published'
  GROUP BY l.project_id;
$$;
REVOKE ALL ON FUNCTION public.project_like_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.project_like_counts() TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Community discussions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.discussions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 5 AND 160),
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 5 AND 4000),
  category TEXT NOT NULL DEFAULT 'General' CHECK (category IN ('General','Doubt','Peer Learning','Campus','Career','Showcase')),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_discussions_created ON public.discussions(status, created_at DESC);
DROP TRIGGER IF EXISTS discussions_stamp_author ON public.discussions;
CREATE TRIGGER discussions_stamp_author BEFORE INSERT ON public.discussions
FOR EACH ROW EXECUTE FUNCTION public.stamp_author_name();

CREATE TABLE IF NOT EXISTS public.discussion_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  discussion_id UUID NOT NULL REFERENCES public.discussions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name TEXT,
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 2 AND 2000),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_replies_discussion ON public.discussion_replies(discussion_id, created_at);
DROP TRIGGER IF EXISTS replies_stamp_author ON public.discussion_replies;
CREATE TRIGGER replies_stamp_author BEFORE INSERT ON public.discussion_replies
FOR EACH ROW EXECUTE FUNCTION public.stamp_author_name();

-- ---------------------------------------------------------------------------
-- 6. Personal planner, daily goals, focus sessions (private per student)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.study_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  due_date DATE,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_study_tasks_user ON public.study_tasks(user_id, completed, due_date);

CREATE TABLE IF NOT EXISTS public.daily_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  goal_date DATE NOT NULL DEFAULT CURRENT_DATE,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_daily_goals_user_date ON public.daily_goals(user_id, goal_date);

CREATE TABLE IF NOT EXISTS public.focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  minutes INTEGER NOT NULL CHECK (minutes BETWEEN 1 AND 180),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_user ON public.focus_sessions(user_id, completed_at DESC);

-- ---------------------------------------------------------------------------
-- 7. Row level security
-- ---------------------------------------------------------------------------
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discussion_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;

-- events
DROP POLICY IF EXISTS "Anyone can read published events" ON public.events;
CREATE POLICY "Anyone can read published events" ON public.events FOR SELECT USING (published = TRUE);
DROP POLICY IF EXISTS "Admin roles can read all events" ON public.events;
CREATE POLICY "Admin roles can read all events" ON public.events FOR SELECT TO authenticated
  USING (public.can_view_admin_data());
DROP POLICY IF EXISTS "Content admins manage events" ON public.events;
CREATE POLICY "Content admins manage events" ON public.events FOR ALL TO authenticated
  USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

-- event registrations
DROP POLICY IF EXISTS "Students read own registrations" ON public.event_registrations;
CREATE POLICY "Students read own registrations" ON public.event_registrations FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.can_view_admin_data());
DROP POLICY IF EXISTS "Students register themselves" ON public.event_registrations;
CREATE POLICY "Students register themselves" ON public.event_registrations FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.is_active_member());
DROP POLICY IF EXISTS "Students cancel own registration" ON public.event_registrations;
CREATE POLICY "Students cancel own registration" ON public.event_registrations FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.can_manage_content());

-- opportunities
DROP POLICY IF EXISTS "Anyone can read published opportunities" ON public.opportunities;
CREATE POLICY "Anyone can read published opportunities" ON public.opportunities FOR SELECT USING (published = TRUE);
DROP POLICY IF EXISTS "Admin roles can read all opportunities" ON public.opportunities;
CREATE POLICY "Admin roles can read all opportunities" ON public.opportunities FOR SELECT TO authenticated
  USING (public.can_view_admin_data());
DROP POLICY IF EXISTS "Content admins manage opportunities" ON public.opportunities;
CREATE POLICY "Content admins manage opportunities" ON public.opportunities FOR ALL TO authenticated
  USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

-- projects
DROP POLICY IF EXISTS "Anyone can read published projects" ON public.projects;
CREATE POLICY "Anyone can read published projects" ON public.projects FOR SELECT USING (status = 'published');
DROP POLICY IF EXISTS "Owners read own projects" ON public.projects;
CREATE POLICY "Owners read own projects" ON public.projects FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Admin roles read all projects" ON public.projects;
CREATE POLICY "Admin roles read all projects" ON public.projects FOR SELECT TO authenticated USING (public.can_view_admin_data());
DROP POLICY IF EXISTS "Students submit pending projects" ON public.projects;
CREATE POLICY "Students submit pending projects" ON public.projects FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending' AND public.is_active_member());
DROP POLICY IF EXISTS "Owners edit own pending projects" ON public.projects;
CREATE POLICY "Owners edit own pending projects" ON public.projects FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND status IN ('pending','rejected'))
  WITH CHECK (auth.uid() = user_id AND status = 'pending');
DROP POLICY IF EXISTS "Owners delete own projects" ON public.projects;
CREATE POLICY "Owners delete own projects" ON public.projects FOR DELETE TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Content admins moderate projects" ON public.projects;
CREATE POLICY "Content admins moderate projects" ON public.projects FOR ALL TO authenticated
  USING (public.can_manage_content()) WITH CHECK (public.can_manage_content());

-- project likes
DROP POLICY IF EXISTS "Students read own likes" ON public.project_likes;
CREATE POLICY "Students read own likes" ON public.project_likes FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Students like as themselves" ON public.project_likes;
CREATE POLICY "Students like as themselves" ON public.project_likes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.is_active_member()
              AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.status = 'published'));
DROP POLICY IF EXISTS "Students unlike" ON public.project_likes;
CREATE POLICY "Students unlike" ON public.project_likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- discussions
DROP POLICY IF EXISTS "Anyone can read published discussions" ON public.discussions;
CREATE POLICY "Anyone can read published discussions" ON public.discussions FOR SELECT USING (status = 'published');
DROP POLICY IF EXISTS "Admin roles read all discussions" ON public.discussions;
CREATE POLICY "Admin roles read all discussions" ON public.discussions FOR SELECT TO authenticated USING (public.can_view_admin_data());
DROP POLICY IF EXISTS "Students start discussions" ON public.discussions;
CREATE POLICY "Students start discussions" ON public.discussions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'published' AND public.is_active_member());
DROP POLICY IF EXISTS "Owners delete own discussions" ON public.discussions;
CREATE POLICY "Owners delete own discussions" ON public.discussions FOR DELETE TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Support admins moderate discussions" ON public.discussions;
CREATE POLICY "Support admins moderate discussions" ON public.discussions FOR ALL TO authenticated
  USING (public.can_support_students()) WITH CHECK (public.can_support_students());

-- replies
DROP POLICY IF EXISTS "Anyone can read published replies" ON public.discussion_replies;
CREATE POLICY "Anyone can read published replies" ON public.discussion_replies FOR SELECT
  USING (status = 'published' AND EXISTS (SELECT 1 FROM public.discussions d WHERE d.id = discussion_id AND d.status = 'published'));
DROP POLICY IF EXISTS "Admin roles read all replies" ON public.discussion_replies;
CREATE POLICY "Admin roles read all replies" ON public.discussion_replies FOR SELECT TO authenticated USING (public.can_view_admin_data());
DROP POLICY IF EXISTS "Students reply" ON public.discussion_replies;
CREATE POLICY "Students reply" ON public.discussion_replies FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'published' AND public.is_active_member());
DROP POLICY IF EXISTS "Owners delete own replies" ON public.discussion_replies;
CREATE POLICY "Owners delete own replies" ON public.discussion_replies FOR DELETE TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Support admins moderate replies" ON public.discussion_replies;
CREATE POLICY "Support admins moderate replies" ON public.discussion_replies FOR ALL TO authenticated
  USING (public.can_support_students()) WITH CHECK (public.can_support_students());

-- planner / goals / focus: strictly private
DROP POLICY IF EXISTS "Students manage own tasks" ON public.study_tasks;
CREATE POLICY "Students manage own tasks" ON public.study_tasks FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Students manage own goals" ON public.daily_goals;
CREATE POLICY "Students manage own goals" ON public.daily_goals FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Students manage own focus sessions" ON public.focus_sessions;
CREATE POLICY "Students manage own focus sessions" ON public.focus_sessions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Public settings (e.g. resource category list) can be read by everyone; writes stay admin-only.
DROP POLICY IF EXISTS "Public can read public platform settings" ON public.platform_settings;
CREATE POLICY "Public can read public platform settings" ON public.platform_settings FOR SELECT
  USING (key IN ('resource_types', 'site_announcement'));

-- ---------------------------------------------------------------------------
-- 8. Analytics RPCs (admin only; computed from real rows)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_admin_analytics(p_days INTEGER DEFAULT 30)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  d INTEGER := LEAST(GREATEST(COALESCE(p_days, 30), 1), 365);
  since TIMESTAMPTZ := date_trunc('day', NOW()) - ((d - 1) || ' days')::INTERVAL;
  result JSONB;
BEGIN
  IF NOT public.can_view_admin_data() THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  SELECT jsonb_build_object(
    'days', d,
    'registrations_by_day', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('day', g.day::DATE, 'count', COALESCE(c.n, 0)) ORDER BY g.day)
      FROM generate_series(since, date_trunc('day', NOW()), '1 day') AS g(day)
      LEFT JOIN (
        SELECT date_trunc('day', created_at) AS day, COUNT(*) AS n
        FROM public.profiles WHERE role = 'student' AND created_at >= since GROUP BY 1
      ) c ON c.day = g.day
    ), '[]'::JSONB),
    'downloads_by_day', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('day', g.day::DATE, 'count', COALESCE(c.n, 0)) ORDER BY g.day)
      FROM generate_series(since, date_trunc('day', NOW()), '1 day') AS g(day)
      LEFT JOIN (
        SELECT date_trunc('day', downloaded_at) AS day, COUNT(*) AS n
        FROM public.downloads WHERE downloaded_at >= since GROUP BY 1
      ) c ON c.day = g.day
    ), '[]'::JSONB),
    'views_by_day', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('day', g.day::DATE, 'count', COALESCE(c.n, 0)) ORDER BY g.day)
      FROM generate_series(since, date_trunc('day', NOW()), '1 day') AS g(day)
      LEFT JOIN (
        SELECT date_trunc('day', viewed_at) AS day, COUNT(*) AS n
        FROM public.resource_views WHERE viewed_at >= since GROUP BY 1
      ) c ON c.day = g.day
    ), '[]'::JSONB),
    'downloads_by_type', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('type', t.resource_type, 'count', t.n) ORDER BY t.n DESC)
      FROM (
        SELECT r.resource_type, COUNT(*) AS n
        FROM public.downloads dl JOIN public.resources r ON r.id = dl.resource_id
        WHERE dl.downloaded_at >= since GROUP BY r.resource_type
      ) t
    ), '[]'::JSONB),
    'top_resources', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'type', t.resource_type, 'downloads', t.n) ORDER BY t.n DESC)
      FROM (
        SELECT r.id, r.title, r.resource_type, COUNT(*) AS n
        FROM public.downloads dl JOIN public.resources r ON r.id = dl.resource_id
        WHERE dl.downloaded_at >= since GROUP BY r.id, r.title, r.resource_type
        ORDER BY n DESC LIMIT 10
      ) t
    ), '[]'::JSONB),
    'active_users', (
      SELECT COUNT(DISTINCT u) FROM (
        SELECT user_id AS u FROM public.downloads WHERE downloaded_at >= since
        UNION SELECT user_id FROM public.resource_views WHERE viewed_at >= since AND user_id IS NOT NULL
      ) a
    ),
    'new_students', (SELECT COUNT(*) FROM public.profiles WHERE role = 'student' AND created_at >= since),
    'downloads', (SELECT COUNT(*) FROM public.downloads WHERE downloaded_at >= since),
    'views', (SELECT COUNT(*) FROM public.resource_views WHERE viewed_at >= since),
    'upcoming_events', (SELECT COUNT(*) FROM public.events WHERE published AND starts_at >= NOW()),
    'event_registrations', (SELECT COUNT(*) FROM public.event_registrations WHERE created_at >= since)
  ) INTO result;

  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.get_admin_analytics(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_admin_analytics(INTEGER) TO authenticated;

-- Per-student recommendation signal: popular published resources for the student's branch/semester
-- is computed client-side from resources + profile; no extra function required.

-- ---------------------------------------------------------------------------
-- 9. Column-level protection for student-editable rows
-- ---------------------------------------------------------------------------
-- Students (and admins, who also use the `authenticated` role) can only touch the
-- content columns below; author_name/user_id are immutable after insert.
REVOKE UPDATE ON public.projects FROM authenticated;
GRANT UPDATE (title, summary, tags, repo_url, demo_url, status) ON public.projects TO authenticated;
REVOKE UPDATE ON public.discussions FROM authenticated;
GRANT UPDATE (status) ON public.discussions TO authenticated;
REVOKE UPDATE ON public.discussion_replies FROM authenticated;
GRANT UPDATE (status) ON public.discussion_replies TO authenticated;

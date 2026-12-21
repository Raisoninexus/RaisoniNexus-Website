CREATE TABLE IF NOT EXISTS public.resource_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_resource_views_resource
  ON public.resource_views(resource_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_resource_views_user
  ON public.resource_views(user_id, viewed_at DESC);

CREATE TABLE IF NOT EXISTS public.resource_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 2000),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (char_length(btrim(action)) BETWEEN 2 AND 120),
  resource_type TEXT,
  resource_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created
  ON public.admin_audit_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::JSONB,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New conversation',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.resource_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can record and read their own resource views" ON public.resource_views;
CREATE POLICY "Users can record their own resource views"
ON public.resource_views FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can read their own resource views" ON public.resource_views;
CREATE POLICY "Users can read their own resource views"
ON public.resource_views FOR SELECT TO authenticated
USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Authorized admins can read resource views" ON public.resource_views;
CREATE POLICY "Authorized admins can read resource views"
ON public.resource_views FOR SELECT TO authenticated
USING (public.can_view_admin_data());

DROP POLICY IF EXISTS "Users can submit resource reports" ON public.resource_reports;
CREATE POLICY "Users can submit resource reports"
ON public.resource_reports FOR INSERT TO authenticated
WITH CHECK (auth.uid() = reporter_id);
DROP POLICY IF EXISTS "Authorized admins can manage resource reports" ON public.resource_reports;
CREATE POLICY "Authorized admins can manage resource reports"
ON public.resource_reports FOR ALL TO authenticated
USING (public.can_support_students())
WITH CHECK (public.can_support_students());

DROP POLICY IF EXISTS "Authorized admins can read audit logs" ON public.admin_audit_logs;
CREATE POLICY "Authorized admins can read audit logs"
ON public.admin_audit_logs FOR SELECT TO authenticated
USING (public.can_view_admin_data());

DROP POLICY IF EXISTS "Only full admins can manage platform settings" ON public.platform_settings;
CREATE POLICY "Only full admins can manage platform settings"
ON public.platform_settings FOR ALL TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users manage their AI conversations" ON public.ai_conversations;
CREATE POLICY "Users manage their AI conversations"
ON public.ai_conversations FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage AI messages in their conversations" ON public.ai_messages;
CREATE POLICY "Users manage AI messages in their conversations"
ON public.ai_messages FOR ALL TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.ai_conversations
    WHERE ai_conversations.id = ai_messages.conversation_id
      AND ai_conversations.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.ai_conversations
    WHERE ai_conversations.id = ai_messages.conversation_id
      AND ai_conversations.user_id = auth.uid()
  )
);

CREATE OR REPLACE FUNCTION public.record_admin_audit(
  p_action TEXT,
  p_resource_type TEXT DEFAULT NULL,
  p_resource_id TEXT DEFAULT NULL,
  p_details JSONB DEFAULT '{}'::JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  new_id UUID;
BEGIN
  IF public.admin_role() IS NULL THEN
    RAISE EXCEPTION 'Admin access required';
  END IF;

  INSERT INTO public.admin_audit_logs(actor_id, action, resource_type, resource_id, details)
  VALUES ((SELECT auth.uid()), p_action, p_resource_type, p_resource_id, COALESCE(p_details, '{}'::JSONB))
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

REVOKE ALL ON FUNCTION public.record_admin_audit(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_admin_audit(TEXT, TEXT, TEXT, JSONB) TO authenticated;

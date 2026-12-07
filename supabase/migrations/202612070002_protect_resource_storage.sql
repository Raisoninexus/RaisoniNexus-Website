-- Protect study-resource storage while preserving all existing database and file records.
-- Limit resource-object reads to content admins; student downloads use signed URLs.
-- Confirm existing file_url values are object paths before serving downloads.

UPDATE storage.buckets
SET public = FALSE
WHERE id = 'resources';

DROP POLICY IF EXISTS "Public can read uploaded files" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can read signed storage files" ON storage.objects;

DROP POLICY IF EXISTS "Public can read public app assets" ON storage.objects;
CREATE POLICY "Public can read public app assets"
ON storage.objects FOR SELECT
USING (bucket_id IN ('thumbnails', 'avatars', 'notices'));

DROP POLICY IF EXISTS "Content admins can read resources" ON storage.objects;
CREATE POLICY "Content admins can read resources"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'resources'
  AND public.can_manage_content()
);

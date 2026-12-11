ALTER TABLE public.site_content ADD COLUMN is_public boolean NOT NULL DEFAULT true;
DROP POLICY IF EXISTS "public read content" ON public.site_content;
CREATE POLICY "visitors read public content" ON public.site_content FOR SELECT TO anon USING (is_public);
CREATE POLICY "signed in read public content" ON public.site_content FOR SELECT TO authenticated USING (is_public OR (select public.has_role((select auth.uid()), 'admin'::app_role)));
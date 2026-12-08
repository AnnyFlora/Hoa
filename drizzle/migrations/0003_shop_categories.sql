CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department text NOT NULL DEFAULT 'Fashion',
  name text NOT NULL,
  parent_id uuid REFERENCES public.categories(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.categories TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read categories" ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "ceo manage categories" ON public.categories FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
ALTER TABLE public.products ADD COLUMN category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL;

DO $$
DECLARE p uuid; d text; top text; subs text[]; s text; i int; j int;
  tree jsonb := '[
   ["Fashion","Men''s Wear",["Joggers","Vintage Shirts","Cotton/Condom Shirts","2-Piece Sets","Jeans","Jalabiya","Trousers/Pants","Shirts","Polos"]],
   ["Fashion","Women''s Wear",["Gowns","2-Piece Sets","Joggers","Tops","Skirts","Bubus","Trousers"]],
   ["Fashion","Men''s Shoes & Bags",["Sneakers","Loafers","Sandals","Palm Slippers","Boots","Armpit Purses/Bags"]],
   ["Fashion","Women''s Shoes",["Heels","Sneakers"]],
   ["Fashion","Wristwatches",[]],
   ["Fashion","Jewelries",[]],
   ["Beauty","Skincare",["Scrubs","Oils","Toners","Clay Masks","Serums","Moisturizers","Cleansers"]],
   ["Beauty","Hair Care",[]],
   ["Beauty","Perfumes",[]]]';
BEGIN
  FOR i IN 0..jsonb_array_length(tree)-1 LOOP
    INSERT INTO public.categories(department,name,sort_order) VALUES (tree->i->>0, tree->i->>1, i) RETURNING id INTO p;
    FOR j IN 0..jsonb_array_length(tree->i->2)-1 LOOP
      INSERT INTO public.categories(department,name,parent_id,sort_order) VALUES (tree->i->>0, tree->i->2->>j, p, j);
    END LOOP;
  END LOOP;
END $$;
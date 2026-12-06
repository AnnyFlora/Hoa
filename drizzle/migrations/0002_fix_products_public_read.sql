drop policy "public read products" on public.products;
create policy "visitors read published products" on public.products for select to anon using (published);
create policy "signed in read products" on public.products for select to authenticated using (published or public.has_role(auth.uid(),'admin'));
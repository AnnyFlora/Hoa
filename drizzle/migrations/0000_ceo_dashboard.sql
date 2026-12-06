create type public.app_role as enum ('admin');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.grant_first_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created_admin after insert on auth.users
for each row execute function public.grant_first_admin();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Fashion',
  price_ngn integer not null default 0,
  image_url text,
  description text not null default '',
  in_stock boolean not null default true,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.service_slots (
  id uuid primary key default gen_random_uuid(),
  service text not null,
  slot_date date not null,
  start_time time not null,
  spaces integer not null default 1,
  is_open boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.site_content (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

grant select on public.products, public.service_slots, public.site_content to anon;
grant select, insert, update, delete on public.products, public.service_slots, public.site_content to authenticated;
grant all on public.products, public.service_slots, public.site_content to service_role;
alter table public.products enable row level security;
alter table public.service_slots enable row level security;
alter table public.site_content enable row level security;

create policy "public read products" on public.products for select to anon, authenticated using (published or public.has_role(auth.uid(),'admin'));
create policy "ceo manage products" on public.products for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "public read slots" on public.service_slots for select to anon, authenticated using (true);
create policy "ceo manage slots" on public.service_slots for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create policy "public read content" on public.site_content for select to anon, authenticated using (true);
create policy "ceo manage content" on public.site_content for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

insert into public.site_content (key, value) values
 ('hero_headline','Style. Skin. Hair. One house.'),
 ('hero_subtitle','Fashion, beauty, spa & salon and stays — curated by Annyflora.'),
 ('founder_note','Every piece and every service in this house is chosen with care. Welcome.'),
 ('contact_phone',''),('contact_address',''),('opening_hours','');

insert into public.products (name, category, price_ngn, description) values
 ('Silk Wrap Dress','Fashion',85000,'Champagne silk, cut to flatter.'),
 ('Gold Hoop Earrings','Fashion',32000,'Light, polished, everyday.'),
 ('Radiance Face Oil','Beauty',24000,'For a soft evening glow.');

insert into public.service_slots (service, slot_date, start_time, spaces) values
 ('Signature Facial', current_date + 2, '10:00', 1),
 ('Silk Press', current_date + 3, '13:00', 2);

create policy "ceo upload images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and public.has_role(auth.uid(),'admin'));
create policy "ceo delete images" on storage.objects for delete to authenticated using (bucket_id = 'product-images' and public.has_role(auth.uid(),'admin'));
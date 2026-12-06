create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text,
  role text not null default 'customer' check (role in ('customer','shop','admin')),
  created_at timestamptz default now()
);
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique not null references public.profiles on delete cascade,
  shop_name text not null,
  city text not null,
  address text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  rating numeric(2,1) not null default 4.0,
  created_at timestamptz default now()
);
create table public.phones (id serial primary key, brand text not null, model text not null);
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles on delete cascade,
  phone_id int not null references public.phones,
  storage text not null,
  condition text not null check (condition in ('new','used','open_box','any')),
  pta_status text not null check (pta_status in ('pta','non_pta','any')),
  min_warranty_months int not null default 0,
  max_budget int not null check (max_budget > 0),
  city text not null,
  notes text,
  status text not null default 'active' check (status in ('active','offers_received','offer_accepted','completed','cancelled','expired')),
  created_at timestamptz default now()
);
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests on delete cascade,
  shop_id uuid not null references public.shops on delete cascade,
  price int not null check (price > 0),
  condition text not null check (condition in ('new','used','open_box')),
  pta_status text not null check (pta_status in ('pta','non_pta')),
  warranty_type text not null check (warranty_type in ('official','shop','none')),
  warranty_months int not null default 0,
  notes text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected','withdrawn','expired','completed')),
  created_at timestamptz default now(),
  unique (request_id, shop_id)
);
create table public.deals (
  id uuid primary key default gen_random_uuid(),
  request_id uuid unique not null references public.requests,
  offer_id uuid not null references public.offers,
  customer_id uuid not null references public.profiles,
  shop_id uuid not null references public.shops,
  agreed_price int not null,
  status text not null default 'awaiting_confirmation' check (status in ('awaiting_confirmation','confirmed','ready','completed','cancelled')),
  created_at timestamptz default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;
create or replace function public.my_approved_shop() returns uuid
language sql stable security definer set search_path = public as $$
  select id from shops where owner_id = auth.uid() and status = 'approved';
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_role text := coalesce(new.raw_user_meta_data->>'role', 'customer');
begin
  if v_role not in ('customer','shop') then v_role := 'customer'; end if;
  insert into profiles (id, full_name, phone, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'phone', v_role);
  if v_role = 'shop' then
    insert into shops (owner_id, shop_name, city, address)
    values (new.id, coalesce(new.raw_user_meta_data->>'shop_name','My Shop'),
            coalesce(new.raw_user_meta_data->>'city','Lahore'), new.raw_user_meta_data->>'address');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.on_request_created() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_model text;
begin
  select brand || ' ' || model into v_model from phones where id = new.phone_id;
  insert into notifications (user_id, title, message)
  select owner_id, 'New buying request', v_model || ' ' || new.storage || ' - budget Rs. ' || new.max_budget || ' in ' || new.city
  from shops where status = 'approved';
  return new;
end $$;
create trigger trg_request_created after insert on public.requests
  for each row execute function public.on_request_created();

create or replace function public.on_offer_created() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_customer uuid; v_model text;
begin
  select r.customer_id, p.brand || ' ' || p.model into v_customer, v_model
  from requests r join phones p on p.id = r.phone_id where r.id = new.request_id;
  update requests set status = 'offers_received' where id = new.request_id and status = 'active';
  insert into notifications (user_id, title, message)
  values (v_customer, 'New offer received', 'A shop offered Rs. ' || new.price || ' for your ' || v_model);
  return new;
end $$;
create trigger trg_offer_created after insert on public.offers
  for each row execute function public.on_offer_created();

create or replace function public.on_shop_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    insert into notifications (user_id, title, message)
    values (new.owner_id, 'Shop ' || new.status, 'Your shop "' || new.shop_name || '" is now ' || new.status || '.');
  end if;
  return new;
end $$;
create trigger trg_shop_status after update of status on public.shops
  for each row execute function public.on_shop_status();

create or replace function public.accept_offer(p_offer_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_offer offers%rowtype; v_req requests%rowtype; v_deal uuid; v_owner uuid;
begin
  select * into v_offer from offers where id = p_offer_id;
  if not found then raise exception 'Offer not found'; end if;
  select * into v_req from requests where id = v_offer.request_id for update;
  if v_req.customer_id <> auth.uid() then raise exception 'Not your request'; end if;
  if v_req.status not in ('active','offers_received') then raise exception 'Request already closed'; end if;
  if v_offer.status <> 'pending' then raise exception 'Offer no longer available'; end if;
  update offers set status = 'accepted' where id = p_offer_id;
  update offers set status = 'rejected' where request_id = v_req.id and id <> p_offer_id and status = 'pending';
  update requests set status = 'offer_accepted' where id = v_req.id;
  insert into deals (request_id, offer_id, customer_id, shop_id, agreed_price)
  values (v_req.id, p_offer_id, v_req.customer_id, v_offer.shop_id, v_offer.price) returning id into v_deal;
  select owner_id into v_owner from shops where id = v_offer.shop_id;
  insert into notifications (user_id, title, message)
  values (v_owner, 'Offer accepted!', 'Your offer of Rs. ' || v_offer.price || ' was accepted. Please confirm availability.');
  insert into notifications (user_id, title, message)
  select s.owner_id, 'Offer not selected', 'The customer chose another shop for this request.'
  from offers o join shops s on s.id = o.shop_id where o.request_id = v_req.id and o.id <> p_offer_id;
  return v_deal;
end $$;
grant execute on function public.accept_offer(uuid) to authenticated;

alter table profiles enable row level security;
alter table shops enable row level security;
alter table phones enable row level security;
alter table requests enable row level security;
alter table offers enable row level security;
alter table deals enable row level security;
alter table notifications enable row level security;

create policy "profiles read" on profiles for select to authenticated using (true);
create policy "profiles update own" on profiles for update to authenticated using (id = auth.uid());
create policy "shops read" on shops for select to authenticated using (true);
create policy "shops admin update" on shops for update to authenticated using (is_admin());
create policy "phones read" on phones for select using (true);
create policy "requests read" on requests for select to authenticated using (true);
create policy "requests insert own" on requests for insert to authenticated with check (customer_id = auth.uid());
create policy "requests update own" on requests for update to authenticated using (customer_id = auth.uid() or is_admin());
create policy "offers read" on offers for select to authenticated using (
  shop_id in (select id from shops where owner_id = auth.uid())
  or exists (select 1 from requests r where r.id = request_id and r.customer_id = auth.uid())
  or is_admin());
create policy "offers insert approved shop" on offers for insert to authenticated with check (
  shop_id = my_approved_shop()
  and exists (select 1 from requests r where r.id = request_id and r.status in ('active','offers_received')));
create policy "offers update own pending" on offers for update to authenticated using (shop_id = my_approved_shop() and status = 'pending');
create policy "deals read" on deals for select to authenticated using (
  customer_id = auth.uid() or shop_id in (select id from shops where owner_id = auth.uid()) or is_admin());
create policy "deals shop update" on deals for update to authenticated using (shop_id in (select id from shops where owner_id = auth.uid()));
create policy "notifications own" on notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications mark read" on notifications for update to authenticated using (user_id = auth.uid());

insert into phones (brand, model) values
 ('Apple','iPhone 16 Pro Max'), ('Apple','iPhone 16'), ('Apple','iPhone 15'),
 ('Samsung','Galaxy S25 Ultra'), ('Samsung','Galaxy A56'), ('Xiaomi','Xiaomi 15'),
 ('Redmi','Redmi Note 14 Pro'), ('Oppo','Reno 13'), ('Vivo','V50'), ('Realme','Realme 14 Pro+'),
 ('Infinix','Note 50 Pro'), ('Tecno','Camon 40 Pro'), ('Google','Pixel 9 Pro'), ('OnePlus','OnePlus 13');

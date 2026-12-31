-- MARIANA database.
-- Rule of thumb: signed-in people may only READ, and only what row level security allows.
-- Every write goes through the Next.js server, which checks who is asking and uses the secret key.

create schema if not exists app;

-- ---------- People ----------
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  handle text not null unique check (handle ~ '^[a-z0-9.]{3,20}$'),
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 140),
  city text not null default '' check (char_length(city) <= 60),
  phone_public text,               -- filled only while "Show my phone number" is on
  discover boolean not null default true,
  last_seen_at timestamptz,        -- null while "Show when I was last online" is off
  created_at timestamptz not null default now()
);
create table profile_private (
  user_id uuid primary key references profiles on delete cascade,
  phone text not null default '',
  privacy jsonb not null default '{"discover":true,"phone":false,"lastSeen":true,"receipts":true,"qr":true}',
  notif jsonb not null default '{"messages":true,"pulse":true,"hubs":false,"megaphone":true,"orders":true}',
  lang text not null default 'en' check (lang in ('en','ne')),
  theme text not null default 'light' check (theme in ('light','dark'))
);
create table blocks (
  blocker_id uuid not null references profiles on delete cascade,
  blocked_id uuid not null references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id), check (blocker_id <> blocked_id)
);

-- ---------- Businesses ----------
create table businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  name text not null check (char_length(name) between 2 and 30),
  handle text not null unique check (handle ~ '^[a-z0-9.]{3,20}$'),
  category text not null default 'Shop' check (char_length(category) <= 30),
  bio text not null default '' check (char_length(bio) <= 160),
  email text not null default '' check (char_length(email) <= 120),
  color text not null default '#0a5560' check (color ~ '^#[0-9a-f]{6}$'),
  logo_url text, cover_url text,
  hours text not null default '' check (char_length(hours) <= 160),
  code text not null, next_order int not null default 1001,
  twin_on boolean not null default false,   -- public, so customers know who is answering
  twin_auto boolean not null default true,
  created_at timestamptz not null default now()
);
create index on businesses (owner_id);
create table shops (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  name text not null check (char_length(name) between 2 and 30),
  address text not null check (char_length(address) between 4 and 60),
  phone text not null default '' check (char_length(phone) <= 20),
  created_at timestamptz not null default now()
);
create unique index on shops (business_id, lower(name));
create table products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  category text not null default 'Other' check (char_length(category) between 1 and 30),
  price int not null check (price between 1 and 9999999),
  stock int not null default 0 check (stock between 0 and 999999),
  description text not null default '' check (char_length(description) <= 600),
  details text[] not null default '{}', sizes text[] not null default '{}',
  colors jsonb not null default '[]', images text[] not null default '{}',
  art text, bg text,                -- drawn picture, used by the sample shop only
  not_at uuid[] not null default '{}',  -- shops that do not carry it
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index on products (business_id);
-- The lowest price is private to the owner, so it never sits in the public product row.
create table product_rules (
  product_id uuid primary key references products on delete cascade,
  floor int not null check (floor >= 1)
);
create table twin_settings (
  business_id uuid primary key references businesses on delete cascade,
  lang text not null default 'auto' check (lang in ('auto','en','ne')),
  negotiate boolean not null default false,
  bulk_qty int not null default 10 check (bulk_qty between 2 and 9999),
  discount int not null default 10 check (discount between 0 and 90)
);
create table faqs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  q text not null check (char_length(q) between 3 and 160),
  a text not null check (char_length(a) between 2 and 600),
  created_at timestamptz not null default now()
);
create index on faqs (business_id);
create table follows (
  user_id uuid not null references profiles on delete cascade,
  business_id uuid not null references businesses on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, business_id)
);
create index on follows (business_id);

-- ---------- Chats ----------
create table conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct','shop')),
  user_a uuid references profiles on delete cascade,
  user_b uuid references profiles on delete cascade,
  business_id uuid references businesses on delete cascade,
  customer_id uuid references profiles on delete cascade,
  product_id uuid references products on delete set null,
  variant text,
  neg jsonb,                       -- the open price offer: {pid, qty, offer, status}
  twin_paused boolean not null default false,
  twin_for uuid,                   -- the message the Twin is answering now
  last_at timestamptz not null default now(),
  last_text text not null default '', last_kind text, last_sender uuid,
  last_from_shop boolean not null default false, last_twin boolean not null default false,
  created_at timestamptz not null default now(),
  check ((kind = 'direct' and user_a < user_b and business_id is null and customer_id is null)
      or (kind = 'shop' and business_id is not null and customer_id is not null and user_a is null and user_b is null))
);
create unique index on conversations (user_a, user_b) where kind = 'direct';
create unique index on conversations (business_id, customer_id) where kind = 'shop';
create index on conversations (customer_id);
create index on conversations (user_b);
create table messages (
  id uuid primary key default gen_random_uuid(),
  conv_id uuid not null references conversations on delete cascade,
  sender_id uuid references profiles on delete set null,
  from_shop boolean not null default false,
  twin boolean not null default false,
  kind text not null default 'text' check (kind in ('text','product','order','image','voice','doc','place','sys')),
  text text not null default '' check (char_length(text) <= 2000),
  data jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp()
);
create index on messages (conv_id, created_at desc);
create table conv_reads (
  conv_id uuid not null references conversations on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  last_read_at timestamptz not null default now(),
  visible boolean not null default true,   -- false when the reader turned read receipts off
  primary key (conv_id, user_id)
);
create table conv_prefs (
  conv_id uuid not null references conversations on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  muted boolean not null default false,
  force_unread boolean not null default false,
  primary key (conv_id, user_id)
);

-- ---------- Orders and the Twin ----------
create table orders (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  business_id uuid not null references businesses on delete cascade,
  customer_id uuid references profiles on delete set null,
  customer_name text not null,
  conv_id uuid references conversations on delete set null,
  product_id uuid references products on delete set null,
  product_name text not null, variant text not null default '',
  qty int not null check (qty between 1 and 9999),
  unit int not null check (unit >= 1), list int not null check (list >= 1),
  -- awaiting: the shop must answer. offered: the customer must answer.
  status text not null default 'awaiting' check (status in ('awaiting','offered','confirmed','rejected')),
  reason text,
  created_at timestamptz not null default now(),
  unique (business_id, code)
);
create index on orders (business_id, created_at desc);
create index on orders (customer_id, created_at desc);
create table twin_activity (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  conv_id uuid references conversations on delete cascade,
  message_id uuid references messages on delete cascade,
  kind text not null check (kind in ('answer','offer','order','handoff')),
  what text not null, ask text not null default '', reply text not null default '', basis text not null default '',
  created_at timestamptz not null default now()
);
create index on twin_activity (business_id, created_at desc);
create table twin_drafts (
  conv_id uuid primary key references conversations on delete cascade,
  ask text not null, reply text not null, plan jsonb not null,
  created_at timestamptz not null default now()
);

-- ---------- Pulse, Hubs, Megaphone, Vault ----------
create table stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles on delete cascade,
  business_id uuid references businesses on delete cascade,
  product_id uuid references products on delete set null,
  image_url text, art text,
  text text not null check (char_length(text) between 1 and 90),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index on stories (expires_at);
create table story_views (
  story_id uuid not null references stories on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  primary key (story_id, user_id)
);
create table hubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 40),
  topic text not null check (char_length(topic) between 2 and 30),
  description text not null default '' check (char_length(description) <= 200),
  image_url text, art text,
  created_by uuid references profiles on delete set null,
  created_at timestamptz not null default now()
);
create table hub_members (
  hub_id uuid not null references hubs on delete cascade,
  user_id uuid not null references profiles on delete cascade,
  role text not null default 'member' check (role in ('organiser','member')),
  primary key (hub_id, user_id)
);
create table threads (
  id uuid primary key default gen_random_uuid(),
  hub_id uuid not null references hubs on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  author_id uuid references profiles on delete set null,
  last_at timestamptz not null default now()
);
create index on threads (hub_id, last_at desc);
create table posts (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references threads on delete cascade,
  author_id uuid references profiles on delete set null,
  business_id uuid references businesses on delete set null,
  author_name text not null,
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on posts (thread_id, created_at);
create table announcements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  product_id uuid references products on delete set null,
  title text not null check (char_length(title) between 3 and 60),
  body text not null check (char_length(body) between 10 and 400),
  audience text not null default 'followers' check (audience in ('followers','repeat')),
  publish_at timestamptz not null default now(),   -- a future time means scheduled
  created_at timestamptz not null default now()
);
create index on announcements (business_id, publish_at desc);
create table docs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles on delete cascade,
  business_id uuid references businesses on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  folder text not null default 'Other' check (char_length(folder) between 1 and 30),
  path text, mime text, size int not null default 0,
  rows jsonb,                      -- receipts made by the app keep their table here
  saved boolean not null default false,
  created_at timestamptz not null default now()
);
create index on docs (owner_id);
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  business_id uuid references businesses on delete cascade,
  announcement_id uuid references announcements on delete cascade,
  icon text not null, text text not null, href text not null,
  read boolean not null default false,
  visible_at timestamptz not null default now()    -- scheduled announcements appear on time
);
create index on notifications (user_id, visible_at desc);

-- ---------- Safety and limits (server only) ----------
create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references profiles on delete set null,
  target_type text not null check (target_type in ('user','business','message','story','hub','post')),
  target_id uuid not null, reason text not null, note text not null default '' check (char_length(note) <= 500),
  status text not null default 'open', created_at timestamptz not null default now()
);
create table support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles on delete set null,
  text text not null check (char_length(text) between 5 and 1000), created_at timestamptz not null default now()
);
create table rate_events (key text not null, at timestamptz not null default now());
create index on rate_events (key, at);

-- ---------- Helpers ----------
create function app.owns(b uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.businesses where id = b and owner_id = (select auth.uid())) $$;

create function app.in_conv(c uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.conversations v left join public.businesses b on b.id = v.business_id
   where v.id = c and (select auth.uid()) in (v.user_a, v.user_b, v.customer_id, b.owner_id)) $$;

create function app.blocked(o uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.blocks where (blocker_id = (select auth.uid()) and blocked_id = o) or (blocker_id = o and blocked_id = (select auth.uid()))) $$;

create function app.direct_contact(o uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.conversations where kind = 'direct'
   and user_a = least(o, (select auth.uid())) and user_b = greatest(o, (select auth.uid()))) $$;

create function app.knows(o uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select app.direct_contact(o)
   or exists (select 1 from public.conversations v join public.businesses b on b.id = v.business_id
     where (b.owner_id = (select auth.uid()) and v.customer_id = o) or (b.owner_id = o and v.customer_id = (select auth.uid())))
   or exists (select 1 from public.hub_members x join public.hub_members y using (hub_id) where x.user_id = (select auth.uid()) and y.user_id = o) $$;

create function app.in_hub(h uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.hub_members where hub_id = h and user_id = (select auth.uid())) $$;

create function app.gets_announcement(b uuid, aud text) returns boolean language sql stable security definer set search_path = '' as
$$ select case aud when 'followers' then exists (select 1 from public.follows where business_id = b and user_id = (select auth.uid()))
   else (select count(*) >= 2 from public.orders where business_id = b and customer_id = (select auth.uid()) and status = 'confirmed') end $$;

-- Keep the chat list line in step with the newest message.
create function app.touch_conv() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind <> 'sys' then
    update public.conversations set last_at = new.created_at, last_text = left(new.text, 120), last_kind = new.kind,
      last_sender = new.sender_id, last_from_shop = new.from_shop, last_twin = new.twin where id = new.conv_id;
  end if;
  return new;
end $$;
create trigger touch_conv after insert on messages for each row execute function app.touch_conv();

-- ---------- Row level security: read rules ----------
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy read on profiles for select to authenticated using (id = (select auth.uid()) or (not app.blocked(id) and (discover or app.knows(id))));
create policy read on profile_private for select to authenticated using (user_id = (select auth.uid()));
create policy read on blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy read on businesses for select to authenticated using (not app.blocked(owner_id));
create policy read on shops for select to authenticated using (true);
create policy read on products for select to authenticated using (true);
create policy read on product_rules for select to authenticated using (exists (select 1 from products p where p.id = product_id and app.owns(p.business_id)));
create policy read on twin_settings for select to authenticated using (app.owns(business_id));
create policy read on faqs for select to authenticated using (app.owns(business_id));
create policy read on follows for select to authenticated using (user_id = (select auth.uid()));
create policy read on conversations for select to authenticated using (app.in_conv(id));
create policy read on messages for select to authenticated using (app.in_conv(conv_id));
create policy read on conv_reads for select to authenticated using (user_id = (select auth.uid()) or (visible and app.in_conv(conv_id)));
create policy read on conv_prefs for select to authenticated using (user_id = (select auth.uid()));
create policy read on orders for select to authenticated using (customer_id = (select auth.uid()) or app.owns(business_id));
create policy read on twin_activity for select to authenticated using (app.owns(business_id));
create policy read on twin_drafts for select to authenticated using (exists (select 1 from conversations c where c.id = conv_id and app.owns(c.business_id)));
create policy read on stories for select to authenticated using (expires_at > now() and (author_id = (select auth.uid()) or (not app.blocked(author_id) and (business_id is not null or app.direct_contact(author_id)))));
create policy read on story_views for select to authenticated using (user_id = (select auth.uid()));
create policy read on hubs for select to authenticated using (true);
create policy read on hub_members for select to authenticated using (user_id = (select auth.uid()) or app.in_hub(hub_id));
create policy read on threads for select to authenticated using (true);
create policy read on posts for select to authenticated using (author_id is null or not app.blocked(author_id));
create policy read on announcements for select to authenticated using (app.owns(business_id) or (publish_at <= now() and app.gets_announcement(business_id, audience)));
create policy read on docs for select to authenticated using (owner_id = (select auth.uid()));
create policy read on notifications for select to authenticated using (user_id = (select auth.uid()) and visible_at <= now());
-- reports, support_messages and rate_events have no policy, so only the server can see them.

-- ---------- Read functions used by the app ----------
-- The chat list for a person (b is null) or for one of their businesses.
create function chat_list(b uuid default null) returns table (
  id uuid, kind text, name text, handle text, pic text, color text, other_user uuid, business_id uuid, twin_on boolean,
  last_seen_at timestamptz, last_at timestamptz, last_text text, last_kind text, last_mine boolean, last_twin boolean, unread bigint, muted boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as uid)
  select v.id, v.kind,
    case when v.kind = 'direct' or b is not null then p.name else z.name end,
    case when v.kind = 'direct' or b is not null then p.handle else z.handle end,
    case when v.kind = 'direct' or b is not null then p.avatar_url else z.logo_url end,
    z.color, p.id, v.business_id, coalesce(z.twin_on, false), p.last_seen_at,
    v.last_at, v.last_text, v.last_kind,
    case when v.kind = 'direct' then v.last_sender = me.uid else v.last_from_shop = (b is not null) end,
    v.last_twin,
    greatest((select count(*) from public.messages m where m.conv_id = v.id and m.kind <> 'sys' and m.created_at > coalesce(r.last_read_at, '-infinity')
      and case when v.kind = 'direct' then m.sender_id is distinct from me.uid else m.from_shop <> (b is not null) end),
      case when f.force_unread then 1 else 0 end),
    coalesce(f.muted, false)
  from me join public.conversations v on
      case when b is null then me.uid in (v.user_a, v.user_b, v.customer_id)
      else v.business_id = b and exists (select 1 from public.businesses o where o.id = b and o.owner_id = me.uid) end
    left join public.businesses z on z.id = v.business_id
    left join public.profiles p on p.id = case when v.kind = 'direct' then case when v.user_a = me.uid then v.user_b else v.user_a end
      when b is not null then v.customer_id else z.owner_id end
    left join public.conv_reads r on r.conv_id = v.id and r.user_id = me.uid
    left join public.conv_prefs f on f.conv_id = v.id and f.user_id = me.uid
  where v.last_kind is not null
  order by v.last_at desc limit 200 $$;

create function hub_list() returns table (id uuid, name text, topic text, description text, image_url text, art text, members bigint, joined boolean)
language sql stable security definer set search_path = '' as $$
  select h.id, h.name, h.topic, h.description, h.image_url, h.art,
    (select count(*) from public.hub_members m where m.hub_id = h.id),
    exists (select 1 from public.hub_members m where m.hub_id = h.id and m.user_id = auth.uid())
  from public.hubs h where auth.uid() is not null order by 7 desc, h.created_at desc limit 200 $$;

create function follower_count(b uuid) returns bigint language sql stable security definer set search_path = '' as
$$ select count(*) from public.follows where business_id = b $$;

-- ---------- Write functions, server only ----------
create function hit_limit(k text, max_hits int, secs int) returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtext(k));
  delete from public.rate_events where key = k and at < now() - make_interval(secs => secs);
  select count(*) into n from public.rate_events where key = k;
  if n >= max_hits then return true; end if;
  insert into public.rate_events (key) values (k);
  return false;
end $$;

-- Every order is made here, so no reply, typed or generated, can go under the shop's lowest price.
create function create_order(c uuid, pid uuid, n int, price int, st text) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare v public.conversations; p public.products; low int; num int; pre text; who text; o public.orders;
begin
  select * into v from public.conversations where id = c and kind = 'shop' for update;
  select * into p from public.products where id = pid and business_id = v.business_id and not archived for update;
  if p.id is null then raise exception 'product_missing'; end if;
  select floor into low from public.product_rules where product_id = pid;
  if price < coalesce(low, p.price) then raise exception 'below_floor'; end if;
  if price > p.price then raise exception 'above_list'; end if;
  if n > p.stock then raise exception 'no_stock'; end if;
  update public.businesses set next_order = next_order + 1 where id = v.business_id returning next_order - 1, code into num, pre;
  select name into who from public.profiles where id = v.customer_id;
  insert into public.orders (code, business_id, customer_id, customer_name, conv_id, product_id, product_name, variant, qty, unit, list, status)
  values (pre || '-' || num, v.business_id, v.customer_id, who, c, pid, p.name, coalesce(v.variant, ''), n, price, p.price, st) returning * into o;
  return o;
end $$;

create function settle_order(oid uuid, yes boolean, why text) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = oid for update;
  if o.id is null or o.status not in ('awaiting', 'offered') then raise exception 'already_settled'; end if;
  if yes then
    update public.products set stock = stock - o.qty where id = o.product_id and stock >= o.qty;
    if not found then raise exception 'no_stock'; end if;
  end if;
  update public.orders set status = case when yes then 'confirmed' else 'rejected' end, reason = why where id = oid returning * into o;
  return o;
end $$;

-- ---------- Who may do what ----------
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
revoke all on reports, support_messages, rate_events from authenticated;
grant all on all tables in schema public to service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function chat_list(uuid), hub_list(), follower_count(uuid) to authenticated;
grant execute on all functions in schema public to service_role;
grant usage on schema app to authenticated, service_role;
revoke execute on function app.touch_conv() from public;

-- ---------- Live updates and private files ----------
alter publication supabase_realtime add table messages, conversations, conv_reads, notifications, orders, twin_drafts;
insert into storage.buckets (id, name, public, file_size_limit) values
  ('vault', 'vault', false, 10485760), ('voice', 'voice', false, 5242880) on conflict (id) do nothing;

-- طرح پایگاه داده برای مرحله‌ی بعد (رزرو آنلاین واقعی، همگام‌سازی چنددستگاهی، پیامک)
-- هر سازمان یک org؛ همه‌ی جدول‌ها با org_id و RLS جدا می‌شوند.
create extension if not exists btree_gist;

create table orgs (id uuid primary key default gen_random_uuid(), name text not null, template text default 'clinic', slug text unique not null, settings jsonb not null default '{}');
create table members (org_id uuid references orgs on delete cascade, user_id uuid references auth.users on delete cascade, role text check (role in ('admin','secretary','doctor')), provider_id uuid, primary key (org_id, user_id));
create table branches (id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs on delete cascade, name text not null);
create table providers (id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs on delete cascade, branch_id uuid references branches, name text not null, hours jsonb, leaves jsonb default '[]', service_ids uuid[] default '{}');
create table services (id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs on delete cascade, name text not null, duration int check (duration > 0), price bigint default 0, deposit bigint default 0);
create table clients (id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs on delete cascade, name text not null, phone text, note text, vip boolean default false, created_at date default current_date, unique (org_id, phone));
create table appointments (
  id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs on delete cascade,
  client_id uuid references clients, service_id uuid references services, provider_id uuid references providers,
  starts_at timestamptz not null, ends_at timestamptz not null, price bigint default 0, deposit bigint default 0,
  status text not null default 'pending' check (status in ('pending','confirmed','done','canceled','noshow')),
  source text default 'staff', note text, reminded boolean default false, package_id uuid,
  -- جلوگیری از هم‌پوشانی نوبت یک ارائه‌دهنده در خود پایگاه داده (نه فقط در رابط)
  constraint no_overlap exclude using gist (provider_id with =, tstzrange(starts_at, ends_at) with &&) where (status not in ('canceled','noshow'))
);
create table waitlist (id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs on delete cascade, name text, phone text, service_id uuid, provider_id uuid, note text, status text default 'waiting', created_at timestamptz default now());
create table packages (id uuid primary key default gen_random_uuid(), org_id uuid not null references orgs on delete cascade, client_id uuid references clients, service_id uuid references services, total int check (total > 0), price bigint default 0);
create table audit (id bigserial primary key, org_id uuid not null references orgs on delete cascade, user_id uuid, text text, at timestamptz default now());

-- RLS: کاربر فقط داده‌ی سازمان خودش را می‌بیند
create function my_orgs() returns setof uuid language sql stable security definer as $$ select org_id from members where user_id = auth.uid() $$;
do $$ declare t text; begin
  foreach t in array array['branches','providers','services','clients','appointments','waitlist','packages','audit'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "org members" on %I for all using (org_id in (select my_orgs())) with check (org_id in (select my_orgs()))', t);
  end loop;
end $$;

-- رزرو عمومی: فقط از طریق تابع امن (بدون دسترسی مستقیم به جدول‌ها)
create function public_slots(p_slug text, p_service uuid, p_from date, p_days int default 14) returns table (day date, t time, provider uuid) language plpgsql security definer as $$ begin
  -- TODO: محاسبه‌ی ساعت‌های خالی مانند store.slotsOn در برنامه
  return;
end $$;
create function public_book(p_slug text, p_service uuid, p_provider uuid, p_start timestamptz, p_name text, p_phone text) returns uuid language plpgsql security definer as $$ declare o uuid; c uuid; a uuid; s services; begin
  select id into o from orgs where slug = p_slug; select * into s from services where id = p_service and org_id = o;
  if o is null or s.id is null then raise exception 'invalid'; end if;
  if p_phone !~ '^09\d{9}$' then raise exception 'phone'; end if;
  if (select count(*) from appointments a2 join clients c2 on c2.id = a2.client_id where a2.org_id = o and a2.source = 'online' and a2.status = 'pending' and c2.phone = p_phone) >= 3 then raise exception 'too many pending'; end if;
  insert into clients (org_id, name, phone) values (o, p_name, p_phone) on conflict (org_id, phone) do update set name = clients.name returning id into c;
  insert into appointments (org_id, client_id, service_id, provider_id, starts_at, ends_at, price, status, source)
    values (o, c, s.id, p_provider, p_start, p_start + make_interval(mins => s.duration), s.price, 'pending', 'online') returning id into a;
  return a;
end $$;

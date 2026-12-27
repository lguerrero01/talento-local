-- Talento Local · esquema Supabase
-- Ejecutar completo en el SQL Editor. Es idempotente para funciones, políticas y triggers.

-- ============ Tablas ============
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'candidato' check (role in ('candidato', 'empresa', 'admin')),
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  plan text not null default 'free' check (plan in ('free', 'pro', 'emprendedor', 'pyme', 'corporativo')),
  plan_until timestamptz,
  profile jsonb,   -- {city, area, years, modality, availability, headline}
  company jsonb,   -- {name, rif, city, verified}
  ats jsonb,       -- último resultado del auditor
  ats_scans int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.vacancies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.profiles on delete cascade,
  company_name text not null default '',
  title text not null,
  city text not null,
  area text not null,
  modality text not null default 'Presencial',
  salary_min int,
  salary_max int,
  description text not null default '',
  requirements text[] not null default '{}',
  questions text[] not null default '{}',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  featured boolean not null default false,
  active boolean not null default true
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  vacancy_id uuid not null references public.vacancies on delete cascade,
  candidate_id uuid not null references public.profiles on delete cascade,
  status text not null default 'enviado' check (status in ('enviado', 'visto', 'revision', 'entrevista', 'finalizado')),
  answers text[] not null default '{}',
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  chat_open boolean not null default false,
  feedback text,
  unique (vacancy_id, candidate_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications on delete cascade,
  from_id uuid not null references public.profiles on delete cascade,
  text text not null check (length(text) between 1 and 2000),
  at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  text text not null,
  link text not null default '/',
  at timestamptz not null default now(),
  visible_at timestamptz not null default now(),
  read boolean not null default false
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  plan text not null check (plan in ('pro', 'pyme', 'corporativo')),
  months int not null default 1 check (months in (1, 3)),
  amount_usd numeric(10, 2) not null,
  amount_bs numeric(14, 2) not null,
  reference text not null check (reference ~ '^[0-9]{4,6}$'),
  phone text not null,
  status text not null default 'pendiente' check (status in ('pendiente', 'aprobado', 'rechazado')),
  created_at timestamptz not null default now()
);

-- Columnas agregadas después: "if not exists" deja correr el archivo de nuevo sobre una base existente.
alter table public.vacancies add column if not exists country text not null default 'Venezuela';
alter table public.vacancies add column if not exists region text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles drop constraint if exists profiles_avatar_url;
alter table public.profiles add constraint profiles_avatar_url
  check (avatar_url is null or avatar_url like 'https://%/storage/v1/object/public/avatars/%');
-- Medio de pago: Pago Móvil (referencia de 4-6 dígitos) o Zinli / Binance Pay / PayPal en USD (ID de la operación).
alter table public.payments add column if not exists method text not null default 'pagomovil';
alter table public.payments drop constraint if exists payments_method_check;
alter table public.payments add constraint payments_method_check check (method in ('pagomovil', 'zinli', 'binance', 'paypal'));
alter table public.payments drop constraint if exists payments_reference_check;
alter table public.payments add constraint payments_reference_check
  check (reference ~ case method when 'pagomovil' then '^[0-9]{4,6}$' else '^[A-Za-z0-9-]{4,40}$' end);
-- Estado de las vacantes venezolanas que ya existían (mismo mapa que places.json → cityRegion).
update public.vacancies v set region = m.region
from (values ('Caracas', 'Distrito Capital'), ('Maracaibo', 'Zulia'), ('Valencia', 'Carabobo'), ('Barquisimeto', 'Lara'),
  ('Maracay', 'Aragua'), ('Ciudad Guayana', 'Bolívar'), ('Barcelona', 'Anzoátegui'), ('Puerto La Cruz', 'Anzoátegui'),
  ('Maturín', 'Monagas'), ('Mérida', 'Mérida'), ('San Cristóbal', 'Táchira'), ('Cumaná', 'Sucre'), ('Barinas', 'Barinas'),
  ('Punto Fijo', 'Falcón'), ('Los Teques', 'Miranda'), ('Ciudad Bolívar', 'Bolívar'), ('Porlamar', 'Nueva Esparta')) as m(city, region)
where v.region is null and v.country = 'Venezuela' and v.city = m.city;
-- Avisos push: los que ya existían no se envían.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'notifications' and column_name = 'pushed_at') then
    alter table public.notifications add column pushed_at timestamptz;
    update public.notifications set pushed_at = now();
  end if;
end $$;
create index if not exists notifications_unpushed on public.notifications (visible_at) where pushed_at is null;

drop index if exists public.vacancies_city_area;
-- Fuente única de precios y límites: la leen los triggers y la app (null = ilimitado).
-- Los valores iniciales solo se insertan si la fila no existe: para cambiar un precio, editar la tabla.
create table if not exists public.plans (
  key text primary key check (key in ('free', 'pro', 'emprendedor', 'pyme', 'corporativo')),
  role text not null check (role in ('candidato', 'empresa')),
  name text not null,
  price numeric(10, 2) not null default 0,
  applications int,     -- candidato: postulaciones por mes
  scans int,            -- candidato: escaneos ATS
  vacancies int,        -- empresa: vacantes activas
  days int,             -- empresa: duración de cada vacante
  visible int,          -- empresa: postulantes visibles por vacante
  advanced_sort boolean not null default false,
  talent_search boolean not null default false,
  featured boolean not null default false
);
insert into public.plans (key, role, name, price, applications, scans, vacancies, days, visible, advanced_sort, talent_search, featured) values
  ('free', 'candidato', 'Básico', 0, 5, 1, null, null, null, false, false, false),
  ('pro', 'candidato', 'Candidato Pro', 2.99, null, null, null, null, null, false, false, false),
  ('emprendedor', 'empresa', 'Emprendedor', 0, null, null, 1, 15, 15, false, false, false),
  ('pyme', 'empresa', 'Pyme / Comercio', 14.99, null, null, 5, 30, null, true, false, false),
  ('corporativo', 'empresa', 'Corporativo / Agencia', 39.99, null, null, null, 30, null, true, true, true)
on conflict (key) do nothing;

create index if not exists vacancies_company on public.vacancies (company_id);
create index if not exists applications_vacancy_order on public.applications (vacancy_id, created_at, id);
create index if not exists payments_user on public.payments (user_id);
create index if not exists applications_vacancy on public.applications (vacancy_id);
create index if not exists applications_candidate on public.applications (candidate_id);
create index if not exists messages_application on public.messages (application_id, at);
create index if not exists notifications_user on public.notifications (user_id, at desc);

-- ============ Helpers (security definer: evitan recursión de RLS) ============
create or replace function public.auth_role() returns text
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from profiles where id = auth.uid()), false)
$$;

/** Plan vigente: un plan pago vencido vuelve al gratis de su rol. */
create or replace function public.effective_plan(p profiles) returns text
language sql stable as $$
  select case
    when p.plan_until is not null and p.plan_until < now() then (case when p.role = 'empresa' then 'emprendedor' else 'free' end)
    else p.plan end
$$;

create or replace function public.auth_plan() returns text
language sql stable security definer set search_path = public as $$
  select effective_plan(p) from profiles p where id = auth.uid()
$$;

create or replace function public.auth_talent_search() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select talent_search from plans where key = auth_plan()), false)
$$;

/** ¿La empresa dueña ve esta postulación? Con tope de visibles (Emprendedor), solo las primeras N por llegada. */
create or replace function public.company_sees(app_vacancy uuid, app_created timestamptz, app_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select (select count(*) from applications a
             where a.vacancy_id = app_vacancy and (a.created_at, a.id) < (app_created, app_id)) < pl.visible
     from vacancies v join profiles p on p.id = v.company_id join plans pl on pl.key = effective_plan(p)
     where v.id = app_vacancy and pl.visible is not null),
    true)
$$;

/** Total de postulaciones por vacante propia, incluidas las que el plan oculta. */
create or replace function public.my_vacancy_totals() returns table (vacancy_id uuid, total bigint)
language sql stable security definer set search_path = public as $$
  select a.vacancy_id, count(*) from applications a join vacancies v on v.id = a.vacancy_id
  where v.company_id = auth.uid() group by a.vacancy_id
$$;

create or replace function public.notify(uid uuid, msg text, url text, delay interval default '0') returns void
language sql security definer set search_path = public as $$
  insert into notifications (user_id, text, link, visible_at) values (uid, msg, url, now() + delay)
$$;
revoke execute on function public.notify(uuid, text, text, interval) from public, anon, authenticated;

-- ============ Alta de usuario ============
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}');
  r text := case when meta->>'role' = 'empresa' then 'empresa' else 'candidato' end;
begin
  if lower(new.email) = 'curriculumdigitalesrd@gmail.com' then r := 'admin'; end if;
  insert into profiles (id, role, name, email, phone, plan, company)
  values (
    new.id, r, coalesce(meta->>'name', ''), coalesce(new.email, ''), coalesce(meta->>'phone', ''),
    case when r = 'empresa' then 'emprendedor' else 'free' end,
    case when r = 'empresa' then jsonb_build_object('name', meta->>'company_name', 'rif', meta->>'rif', 'city', meta->>'city',
      'country', coalesce(meta->>'country', 'Venezuela'), 'region', meta->>'region', 'verified', false) end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

/** Solo admin cambia rol, plan, vencimiento o el sello de verificada. */
create or replace function public.protect_profile() returns trigger
language plpgsql set search_path = public as $$ -- sin security definer: current_user debe ser quien hace el update
begin
  if not is_admin() and current_user = 'authenticated' then
    new.role := old.role;
    new.plan := old.plan;
    new.plan_until := old.plan_until;
    new.email := old.email;
    new.ats_scans := greatest(new.ats_scans, old.ats_scans);
    if old.company is not null then
      new.company := jsonb_set(coalesce(new.company, old.company), '{verified}', coalesce(old.company->'verified', 'false'));
    end if;
  end if;
  return new;
end $$;

drop trigger if exists protect_profile on public.profiles;
create trigger protect_profile before update on public.profiles
  for each row execute function public.protect_profile();

-- ============ Vacantes ============
create or replace function public.before_vacancy() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  pl plans;
begin
  select * into me from profiles where id = new.company_id;
  if me.role <> 'empresa' then raise exception 'Solo empresas publican vacantes'; end if;
  select * into pl from plans where key = effective_plan(me);
  if pl.vacancies is not null
     and (select count(*) from vacancies where company_id = new.company_id and active and expires_at > now()) >= pl.vacancies then
    raise exception 'Tu plan permite % vacante(s) activa(s). Mejora tu plan para publicar más.', pl.vacancies;
  end if;
  new.company_name := coalesce(me.company->>'name', me.name);
  new.country := coalesce(nullif(trim(new.country), ''), 'Venezuela');
  new.city := trim(new.city);
  new.created_at := now();
  new.expires_at := now() + make_interval(days => coalesce(pl.days, 30));
  new.featured := pl.featured;
  new.active := true;
  return new;
end $$;

drop trigger if exists before_vacancy on public.vacancies;
create trigger before_vacancy before insert on public.vacancies
  for each row when (new.company_id is not null) execute function public.before_vacancy();

/** Alertas: candidatos de la misma ciudad (y país) y área. Pro al instante, gratis 24 h después. */
create or replace function public.after_vacancy() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, text, link, visible_at)
  select p.id, 'Nueva vacante en ' || new.city || ': ' || new.title, '/empleos/' || new.id,
         now() + case when effective_plan(p) = 'pro' then interval '0' else interval '24 hours' end
  from profiles p
  where p.role = 'candidato' and lower(p.profile->>'city') = lower(new.city) and p.profile->>'area' = new.area
    and coalesce(p.profile->>'country', 'Venezuela') = new.country;
  return new;
end $$;

drop trigger if exists after_vacancy on public.vacancies;
create trigger after_vacancy after insert on public.vacancies
  for each row execute function public.after_vacancy();

-- ============ Postulaciones ============
create or replace function public.before_application() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  me profiles;
  max_apps int;
begin
  select * into me from profiles where id = new.candidate_id;
  select applications into max_apps from plans where key = effective_plan(me);
  if max_apps is not null and (
    select count(*) from applications where candidate_id = new.candidate_id and created_at >= date_trunc('month', now())
  ) >= max_apps then
    raise exception 'Llegaste al límite de % postulaciones del mes. Hazte Pro para postularte sin límite.', max_apps;
  end if;
  new.status := 'enviado';
  new.created_at := now();
  new.seen_at := null;
  new.chat_open := false;
  new.feedback := null;
  return new;
end $$;

drop trigger if exists before_application on public.applications;
create trigger before_application before insert on public.applications
  for each row execute function public.before_application();

create or replace function public.on_application_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v vacancies;
  label text;
begin
  new.vacancy_id := old.vacancy_id;
  new.candidate_id := old.candidate_id;
  if new.status <> 'enviado' and new.seen_at is null then new.seen_at := now(); end if;
  if new.status = 'entrevista' then new.chat_open := true; end if;
  if new.status <> old.status then
    select * into v from vacancies where id = new.vacancy_id;
    label := case new.status when 'visto' then 'CV visto' when 'revision' then 'En revisión' when 'entrevista' then 'Entrevista' when 'finalizado' then 'Finalizado' else 'Enviado' end;
    perform notify(new.candidate_id, v.company_name || ': tu postulación a "' || v.title || '" pasó a ' || label, '/panel');
  end if;
  return new;
end $$;

drop trigger if exists on_application_update on public.applications;
create trigger on_application_update before update on public.applications
  for each row execute function public.on_application_update();

-- ============ Mensajes ============
create or replace function public.after_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  a applications;
  v vacancies;
  sender profiles;
begin
  select * into a from applications where id = new.application_id;
  select * into v from vacancies where id = a.vacancy_id;
  select * into sender from profiles where id = new.from_id;
  if new.from_id = a.candidate_id then
    perform notify(v.company_id, 'Nuevo mensaje de ' || sender.name, '/empresa/vacante/' || v.id);
  else
    perform notify(a.candidate_id, 'Nuevo mensaje de ' || v.company_name, '/panel');
  end if;
  return new;
end $$;

drop trigger if exists after_message on public.messages;
create trigger after_message after insert on public.messages
  for each row execute function public.after_message();

-- ============ Pagos ============
/** El monto en USD sale de la tabla plans (3 meses = 2x). Bs se escala a la tasa usada por el cliente. */
create or replace function public.before_payment() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  usd numeric := (select price from plans where key = new.plan) * (case new.months when 3 then 2 else 1 end);
begin
  new.amount_bs := round(usd * new.amount_bs / nullif(new.amount_usd, 0), 2);
  new.amount_usd := usd;
  new.status := 'pendiente';
  new.created_at := now();
  return new;
end $$;

drop trigger if exists before_payment on public.payments;
create trigger before_payment before insert on public.payments
  for each row execute function public.before_payment();

create or replace function public.on_payment_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = old.status then return new; end if;
  if new.status = 'aprobado' then
    update profiles set plan = new.plan, plan_until = now() + make_interval(days => 30 * new.months) where id = new.user_id;
    perform notify(new.user_id, '¡Pago confirmado! Tu plan ya está activo.', '/planes');
  elsif new.status = 'rechazado' then
    perform notify(new.user_id, 'No pudimos verificar tu pago. Revisa la referencia e intenta de nuevo.', '/planes');
  end if;
  return new;
end $$;

drop trigger if exists on_payment_update on public.payments;
create trigger on_payment_update after update on public.payments
  for each row execute function public.on_payment_update();

-- ============ RPC: invitar candidato (Plan Corporativo) ============
create or replace function public.invite_candidate(candidate uuid, vacancy uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v vacancies;
begin
  select * into v from vacancies where id = vacancy and company_id = auth.uid();
  if v.id is null or not auth_talent_search() then raise exception 'No autorizado'; end if;
  perform notify(candidate, v.company_name || ' te invita a postularte: ' || v.title, '/empleos/' || v.id);
end $$;

-- ============ Vista pública de empresas (sin contacto) ============
create or replace view public.public_companies as
  select id, company, effective_plan(p) as plan, avatar_url from profiles p where role = 'empresa';

-- ============ RLS ============
-- (select fn()) hace que Postgres evalúe la función una vez por consulta y no por fila.
alter table public.profiles enable row level security;
alter table public.vacancies enable row level security;
alter table public.applications enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.payments enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or (select is_admin())
  or (role = 'candidato' and (select auth_role()) = 'empresa' and (
    (select auth_talent_search())
    or exists (select 1 from applications a join vacancies v on v.id = a.vacancy_id where a.candidate_id = profiles.id and v.company_id = (select auth.uid()))
  ))
);
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated using (id = (select auth.uid()) or (select is_admin()));

drop policy if exists vacancies_select on public.vacancies;
create policy vacancies_select on public.vacancies for select to anon, authenticated using (
  (active and expires_at > now()) or company_id = (select auth.uid()) or (select is_admin())
);
drop policy if exists vacancies_insert on public.vacancies;
create policy vacancies_insert on public.vacancies for insert to authenticated with check (company_id = (select auth.uid()));
drop policy if exists vacancies_update on public.vacancies;
create policy vacancies_update on public.vacancies for update to authenticated using (company_id = (select auth.uid()) or (select is_admin()));
-- Borrar es solo del admin (borra también postulaciones y mensajes en cascada). La empresa cierra, no borra.
drop policy if exists vacancies_delete on public.vacancies;
create policy vacancies_delete on public.vacancies for delete to authenticated using ((select is_admin()));

drop policy if exists applications_select on public.applications;
create policy applications_select on public.applications for select to authenticated using (
  candidate_id = (select auth.uid()) or (select is_admin())
  or (exists (select 1 from vacancies v where v.id = vacancy_id and v.company_id = (select auth.uid()))
      and company_sees(vacancy_id, created_at, id))
);
drop policy if exists applications_insert on public.applications;
create policy applications_insert on public.applications for insert to authenticated with check (
  candidate_id = (select auth.uid()) and (select auth_role()) = 'candidato'
);
drop policy if exists applications_update on public.applications;
create policy applications_update on public.applications for update to authenticated using (
  exists (select 1 from vacancies v where v.id = vacancy_id and v.company_id = (select auth.uid()))
  and company_sees(vacancy_id, created_at, id)
);

alter table public.plans enable row level security;
drop policy if exists plans_select on public.plans;
create policy plans_select on public.plans for select to anon, authenticated using (true);
drop policy if exists plans_update on public.plans;
create policy plans_update on public.plans for update to authenticated using ((select is_admin()));

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated using (
  exists (select 1 from applications a join vacancies v on v.id = a.vacancy_id
          where a.id = application_id and (a.candidate_id = (select auth.uid()) or v.company_id = (select auth.uid())))
);
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated with check (
  from_id = (select auth.uid()) and exists (
    select 1 from applications a join vacancies v on v.id = a.vacancy_id
    where a.id = application_id and a.chat_open and (a.candidate_id = (select auth.uid()) or v.company_id = (select auth.uid())))
);

drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated using (user_id = (select auth.uid()) and visible_at <= now());
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated using (user_id = (select auth.uid()));

drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments for select to authenticated using (user_id = (select auth.uid()) or (select is_admin()));
drop policy if exists payments_insert on public.payments;
create policy payments_insert on public.payments for insert to authenticated with check (
  user_id = (select auth.uid()) and (
    ((select auth_role()) = 'candidato' and plan = 'pro') or ((select auth_role()) = 'empresa' and plan in ('pyme', 'corporativo'))
  )
);
drop policy if exists payments_update on public.payments;
create policy payments_update on public.payments for update to authenticated using ((select is_admin()));

-- ============ Storage: CVs privados ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cvs', 'cvs', false, 5242880, array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

drop policy if exists cvs_own on storage.objects;
create policy cvs_own on storage.objects for all to authenticated
  using (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'cvs' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists cvs_company on storage.objects;
create policy cvs_company on storage.objects for select to authenticated using (
  bucket_id = 'cvs' and exists (
    select 1 from public.applications a join public.vacancies v on v.id = a.vacancy_id
    where a.candidate_id::text = (storage.foldername(name))[1] and v.company_id = (select auth.uid()))
);

-- ============ CVs del editor (cv.empleatedigital.com) ============
-- El equipo de Curriculum Digitales arma CVs de clientes y los guarda aquí. Solo el admin los ve.
create table if not exists public.cv_documents (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null,
  client_name text generated always as (coalesce(data->'personal'->>'nombre', '')) stored,
  client_role text generated always as (coalesce(data->'personal'->>'cargo', '')) stored,
  created_by uuid references public.profiles on delete set null,
  updated_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cv_documents_updated on public.cv_documents (updated_at desc);

/** Quién y cuándo tocó cada CV lo pone la base, no el cliente. */
create or replace function public.before_cv_document() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists before_cv_document on public.cv_documents;
create trigger before_cv_document before insert or update on public.cv_documents
  for each row execute function public.before_cv_document();

alter table public.cv_documents enable row level security;
drop policy if exists cv_documents_admin on public.cv_documents;
create policy cv_documents_admin on public.cv_documents for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));
grant select, insert, update, delete on public.cv_documents to authenticated;

-- CVs en PDF subidos al editor (p. ej. el archivo histórico de Drive). El PDF y su miniatura
-- viven en el bucket privado cv-files como <id>.pdf y <id>.jpg; document_id apunta a la versión editable.
create table if not exists public.cv_files (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  size integer not null default 0,
  pages integer not null default 1,
  document_id uuid references public.cv_documents on delete set null,
  created_by uuid references public.profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists cv_files_name on public.cv_files (name);

alter table public.cv_files enable row level security;
drop policy if exists cv_files_admin on public.cv_files;
create policy cv_files_admin on public.cv_files for all to authenticated
  using ((select is_admin())) with check ((select is_admin()));
grant select, insert, update, delete on public.cv_files to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cv-files', 'cv-files', false, 15728640, array['application/pdf', 'image/jpeg'])
on conflict (id) do nothing;
drop policy if exists cv_files_admin on storage.objects;
create policy cv_files_admin on storage.objects for all to authenticated
  using (bucket_id = 'cv-files' and (select is_admin()))
  with check (bucket_id = 'cv-files' and (select is_admin()));

-- ============ Datos de cobro editables (Pago Móvil, Zinli, Binance Pay, PayPal, WhatsApp, tasa BCV) ============
-- Claves: pagoMovil {banco, rif, telefono, titular}, zinli {correo, titular}, binance {payId, usuario}, paypal {correo, usuario},
-- whatsapp (texto), tasaBcv (número). Sin fila, la app usa sus valores iniciales; Zinli/Binance/PayPal vacíos = no se ofrecen.
create table if not exists public.settings (
  key text primary key,
  value jsonb not null
);
alter table public.settings drop constraint if exists settings_key_check;
alter table public.settings add constraint settings_key_check check (key in ('pagoMovil', 'zinli', 'binance', 'paypal', 'whatsapp', 'tasaBcv'));
alter table public.settings enable row level security;
drop policy if exists settings_select on public.settings;
create policy settings_select on public.settings for select to anon, authenticated using (true);
drop policy if exists settings_write on public.settings;
create policy settings_write on public.settings for all to authenticated using ((select is_admin())) with check ((select is_admin()));
grant select on public.settings to anon, authenticated;
grant insert, update on public.settings to authenticated;

-- ============ Storage: logos de empresas y fotos de candidatos (públicos) ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists avatars_own on storage.objects;
create policy avatars_own on storage.objects for all to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ============ Avisos push (Web Push) ============
-- Cada navegador suscrito. La Edge Function send-push (supabase/functions) los lee con la service role.
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_own on public.push_subscriptions;
create policy push_own on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, insert, update, delete on public.push_subscriptions to authenticated;

/** Guarda la suscripción de este navegador para quien tiene la sesión, aunque antes fuera de otro usuario. */
create or replace function public.save_push_subscription(sub_endpoint text, sub_p256dh text, sub_auth text) returns void
language sql security definer set search_path = public as $$
  insert into push_subscriptions (endpoint, user_id, p256dh, auth) values (sub_endpoint, auth.uid(), sub_p256dh, sub_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth
$$;
revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- Claves VAPID: las crea send-push la primera vez. Sin políticas: solo la service role (la función) las ve.
create table if not exists public.push_keys (
  id int primary key check (id = 1),
  public_key text not null,
  private_key text not null
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;
-- Lo que usa send-push con la service role (este proyecto no da permisos por defecto en tablas nuevas).
grant select, insert on public.push_keys to service_role;
grant select, update on public.notifications to service_role;
grant select, delete on public.push_subscriptions to service_role;

-- Secreto compartido entre la base y send-push: se genera solo, en Vault, y nadie lo copia a mano.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'push_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'push_secret');
  end if;
end $$;
create or replace function public.push_secret() returns text
language sql stable security definer set search_path = public as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'push_secret'
$$;
revoke execute on function public.push_secret() from public, anon, authenticated;
grant execute on function public.push_secret() to service_role;

-- Llama a send-push con pg_net, firmando con push_secret.
create extension if not exists pg_net with schema extensions;
create or replace function public.push_dispatch() returns void
language plpgsql security definer set search_path = public as $$
declare
  secret text;
begin
  -- Nada pendiente (lo normal en cada pasada del cron): no se llama a la función. Usa notifications_unpushed.
  if not exists (select 1 from notifications where pushed_at is null and visible_at <= now()) then return; end if;
  secret := push_secret();
  perform net.http_post(
    url := 'https://heydzivcdjxxtpuavbzw.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', secret),
    body := '{}'::jsonb
  );
end $$;
revoke execute on function public.push_dispatch() from public, anon, authenticated;

-- Un llamado por inserción (no por fila): una vacante que alerta a 500 candidatos hace un solo llamado.
-- Si todas las filas nuevas tienen demora (plan gratis), no llama: las manda el cron.
create or replace function public.after_notification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from inserted where visible_at <= now()) then perform push_dispatch(); end if;
  return null;
end $$;
drop trigger if exists after_notification on public.notifications;
create trigger after_notification after insert on public.notifications
  referencing new table as inserted
  for each statement execute function public.after_notification();

-- Las alertas con demora (plan gratis, 24 h) salen en la siguiente pasada del cron.
create extension if not exists pg_cron;
select cron.schedule('push-delayed', '*/10 * * * *', 'select public.push_dispatch()');

-- ============ Tasa BCV automática ============
-- Cada hora copia la tasa oficial de dolarapi.com a settings.tasaBcv. Si la API falla o responde algo raro, la función
-- da error (queda en cron.job_run_details) y sigue vigente la última tasa guardada.
create extension if not exists http with schema extensions;
create or replace function public.refresh_tasa_bcv() returns numeric
language plpgsql security definer set search_path = public, extensions as $$
declare
  res record;
  tasa numeric;
begin
  select status, content into res from http_get('https://ve.dolarapi.com/v1/dolares/oficial');
  if res.status is distinct from 200 then raise exception 'dolarapi respondió %', res.status; end if;
  tasa := (res.content::jsonb ->> 'promedio')::numeric;
  if tasa is null or tasa <= 0 then raise exception 'dolarapi sin tasa válida: %', left(res.content, 200); end if;
  insert into settings (key, value) values ('tasaBcv', to_jsonb(tasa))
  on conflict (key) do update set value = excluded.value;
  return tasa;
end $$;
revoke execute on function public.refresh_tasa_bcv() from public, anon, authenticated;
select cron.schedule('tasa-bcv', '5 * * * *', 'select public.refresh_tasa_bcv()');

-- ============ Realtime ============
do $$
declare t text;
begin
  foreach t in array array['messages', 'notifications', 'applications'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ============ Vacantes de ejemplo (sin empresa dueña) ============
insert into public.vacancies (company_name, title, city, area, modality, salary_min, salary_max, description, requirements, questions, featured, created_at)
select * from (values
  ('Grupo Ávila Retail', 'Ejecutivo(a) de Ventas Corporativas', 'Caracas', 'Ventas y Comercial', 'Presencial', 450, 700, 'Atender cartera de clientes corporativos en Chacao y Las Mercedes. Comisiones atractivas.', array['2+ años en ventas B2B', 'Manejo de CRM', 'Vehículo propio (deseable)'], array['¿Tienes disponibilidad inmediata?', '¿Cuentas con vehículo propio?'], true, now() - interval '1 day'),
  ('Grupo Ávila Retail', 'Cajero(a) – Tienda Sambil', 'Caracas', 'Atención al Cliente', 'Presencial', 250, 320, 'Atención en caja y punto de venta en tienda por departamento. Turnos rotativos.', array['Experiencia en caja', 'Manejo de punto de venta', 'Bachiller'], array['¿Tienes disponibilidad inmediata?'], false, now() - interval '2 days'),
  ('Grupo Ávila Retail', 'Community Manager', 'Caracas', 'Marketing y Diseño', 'Híbrido', 400, 550, 'Gestión de redes sociales de 3 marcas del grupo. Planificación de contenido y reportes mensuales.', array['Portafolio de redes', 'Canva / Photoshop', 'Meta Ads'], array['¿Tienes disponibilidad inmediata?'], false, now() - interval '4 days'),
  ('Farmacia La Esquina', 'Auxiliar de Farmacia', 'Valencia', 'Salud', 'Presencial', 280, 350, 'Despacho de medicamentos, control de inventario y atención al público en sede San Diego.', array['Curso de auxiliar de farmacia', '1 año de experiencia', 'Disponibilidad fines de semana'], array['¿Tienes disponibilidad inmediata?'], true, now() - interval '1 day'),
  ('Farmacia La Esquina', 'Analista Contable', 'Valencia', 'Administración y Finanzas', 'Presencial', 500, 650, 'Registro contable, conciliaciones bancarias y declaraciones de IVA e ISLR.', array['Lic. en Contaduría', 'Dominio de Excel', 'Experiencia con SENIAT'], array['¿Tienes disponibilidad inmediata?'], false, now() - interval '6 days'),
  ('Distribuidora Andina', 'Chofer Repartidor (Licencia 4ta)', 'Mérida', 'Logística y Transporte', 'Presencial', 300, 400, 'Distribución de mercancía a comercios del estado Mérida. Ruta fija de lunes a sábado.', array['Licencia de 4to grado', 'Certificado médico vigente', 'Conocer rutas de Mérida'], array['¿Tienes licencia de 4to grado vigente?'], false, now() - interval '3 days'),
  ('Distribuidora Andina', 'Jefe(a) de Almacén', 'Mérida', 'Logística y Transporte', 'Presencial', 600, 800, 'Liderar equipo de 6 personas, control de kardex, recepción y despacho.', array['3+ años en almacén', 'Manejo de kardex', 'Liderazgo de equipos'], array['¿Tienes disponibilidad inmediata?'], true, now() - interval '8 days'),
  ('Café Pilón Maracay', 'Barista', 'Maracay', 'Gastronomía y Turismo', 'Presencial', 220, 300, 'Preparación de bebidas de café de especialidad y atención en barra.', array['Experiencia como barista', 'Certificado de manipulación de alimentos'], array['¿Tienes disponibilidad inmediata?'], false, now() - interval '2 days'),
  ('TecnoServicios Zulia', 'Técnico(a) de Soporte IT', 'Maracaibo', 'Tecnología', 'Presencial', 450, 600, 'Soporte a usuarios, redes y mantenimiento de equipos en clientes corporativos.', array['TSU en Informática', 'Redes y cableado', 'Windows / Linux'], array['¿Tienes disponibilidad inmediata?'], false, now() - interval '1 day'),
  ('TecnoServicios Zulia', 'Desarrollador(a) Angular', 'Maracaibo', 'Tecnología', 'Remoto', 900, 1300, 'Desarrollo de aplicaciones web para clientes de la región. Equipo ágil.', array['2+ años con Angular y TypeScript', 'Git', 'Consumo de APIs REST'], array['¿Tienes disponibilidad inmediata?'], true, now() - interval '5 days'),
  ('Grupo Ávila Retail', 'Supervisor(a) de Tienda', 'Barquisimeto', 'Ventas y Comercial', 'Presencial', 550, 700, 'Supervisar equipo de ventas, inventario y cumplimiento de metas en tienda Barquisimeto.', array['Experiencia en retail', 'Manejo de personal', 'Metas comerciales'], array['¿Tienes disponibilidad inmediata?'], false, now() - interval '3 days'),
  ('Farmacia La Esquina', 'Enfermero(a) Turno Noche', 'Valencia', 'Salud', 'Presencial', null, null, 'Atención de pacientes en área de emergencia. Turno 7pm a 7am.', array['Lic. o TSU en Enfermería', 'Bioseguridad', 'Disponibilidad nocturna'], array['¿Tienes disponibilidad inmediata?'], false, now() - interval '9 days')
) as s(company_name, title, city, area, modality, salary_min, salary_max, description, requirements, questions, featured, created_at)
where not exists (select 1 from public.vacancies where company_id is null);

-- ============ Permisos (las filas visibles las decide RLS) ============
grant usage on schema public to anon, authenticated;
grant select on public.vacancies, public.public_companies to anon;
grant delete on public.vacancies to authenticated;
grant select, insert, update on public.profiles, public.vacancies, public.applications, public.messages, public.notifications, public.payments to authenticated;
grant select on public.public_companies to authenticated;
grant execute on function public.auth_role(), public.is_admin(), public.auth_plan(), public.effective_plan(public.profiles) to anon, authenticated;
grant execute on function public.invite_candidate(uuid, uuid) to authenticated;
grant select on public.plans to anon, authenticated;
grant update on public.plans to authenticated;
grant execute on function public.auth_talent_search(), public.company_sees(uuid, timestamptz, uuid) to authenticated;
grant execute on function public.my_vacancy_totals() to authenticated;

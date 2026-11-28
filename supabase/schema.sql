-- ============================================================================
-- NutriLens IA - Esquema de Base de Datos, RLS, RPC Transaccionales y Storage
-- Tablas en español: perfiles, comidas, alimentos_comida, registros_agua,
--                    registros_peso, cuotas_analisis_ia
-- ============================================================================

-- 1. Función para actualizar automáticamente updated_at (SECURITY INVOKER)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 2. Tabla de perfiles y metas nutricionales
create table if not exists public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  age integer check (age is null or (age >= 12 and age <= 110)),
  sex text check (sex is null or sex in ('male', 'female')),
  height_cm numeric(5, 1) check (height_cm is null or (height_cm >= 100 and height_cm <= 250)),
  weight_kg numeric(5, 1) check (weight_kg is null or (weight_kg >= 25 and weight_kg <= 350)),
  activity_level text check (
    activity_level is null
    or activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')
  ),
  goal text check (goal is null or goal in ('cut', 'maintain', 'bulk')),
  target_calories integer not null default 2200 check (target_calories >= 800 and target_calories <= 8000),
  target_protein_g integer not null default 160 check (target_protein_g >= 20 and target_protein_g <= 600),
  target_carbs_g integer not null default 220 check (target_carbs_g >= 0 and target_carbs_g <= 1000),
  target_fat_g integer not null default 70 check (target_fat_g >= 10 and target_fat_g <= 400),
  target_water_ml integer not null default 2500 check (target_water_ml >= 500 and target_water_ml <= 10000),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.perfiles;
create trigger trg_profiles_updated_at
  before update on public.perfiles
  for each row
  execute function public.set_updated_at();

-- Trigger automático para crear perfil al registrarse en auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, full_name)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- 3. Tabla de comidas registradas
create table if not exists public.comidas (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_date date not null default current_date,
  meal_type text not null check (
    meal_type in ('breakfast', 'lunch', 'dinner', 'snack', 'pre_workout', 'post_workout')
  ),
  title text not null,
  user_notes text,
  image_path text,
  total_calories integer not null default 0 check (total_calories >= 0 and total_calories <= 30000),
  total_protein_g numeric(7, 1) not null default 0 check (total_protein_g >= 0 and total_protein_g <= 5000),
  total_carbs_g numeric(7, 1) not null default 0 check (total_carbs_g >= 0 and total_carbs_g <= 5000),
  total_fat_g numeric(7, 1) not null default 0 check (total_fat_g >= 0 and total_fat_g <= 5000),
  ai_confidence text,
  ai_notes text,
  created_at timestamptz not null default now(),
  constraint comidas_image_path_owner_chk check (
    image_path is null or image_path like (user_id::text || '/%')
  )
);

-- Asegurar constraint en bases ya creadas previamente
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'comidas_image_path_owner_chk'
  ) then
    alter table public.comidas
      add constraint comidas_image_path_owner_chk
      check (image_path is null or image_path like (user_id::text || '/%'));
  end if;
end;
$$;

create index if not exists meals_user_date_idx
  on public.comidas (user_id, logged_date desc);

-- 4. Tabla de alimentos individuales dentro de cada comida
create table if not exists public.alimentos_comida (
  id bigint generated always as identity primary key,
  meal_id bigint not null references public.comidas (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  portion_label text not null default '',
  grams numeric(7, 1) not null default 0 check (grams >= 0 and grams <= 20000),
  calories integer not null default 0 check (calories >= 0 and calories <= 20000),
  protein_g numeric(6, 1) not null default 0 check (protein_g >= 0 and protein_g <= 2000),
  carbs_g numeric(6, 1) not null default 0 check (carbs_g >= 0 and carbs_g <= 2000),
  fat_g numeric(6, 1) not null default 0 check (fat_g >= 0 and fat_g <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists meal_items_meal_id_idx
  on public.alimentos_comida (meal_id);

create index if not exists meal_items_user_id_idx
  on public.alimentos_comida (user_id);

-- 5. Tabla de registros diarios de hidratación
create table if not exists public.registros_agua (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_date date not null default current_date,
  amount_ml integer not null check (amount_ml > 0 and amount_ml <= 5000),
  created_at timestamptz not null default now()
);

create index if not exists water_logs_user_date_idx
  on public.registros_agua (user_id, logged_date desc);

-- 6. Tabla de registros de peso corporal
create table if not exists public.registros_peso (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  logged_date date not null default current_date,
  weight_kg numeric(5, 1) not null check (weight_kg > 20 and weight_kg < 400),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, logged_date)
);

create index if not exists weight_logs_user_date_idx
  on public.registros_peso (user_id, logged_date desc);

-- 7. Tabla de control de cuotas para análisis de IA (/api/analyze-meal)
create table if not exists public.cuotas_analisis_ia (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists ai_quota_user_created_idx
  on public.cuotas_analisis_ia (user_id, created_at desc);

-- ============================================================================
-- Permisos de acceso Data API (defensa en profundidad + RLS)
-- ============================================================================

revoke all on table
  public.perfiles,
  public.comidas,
  public.alimentos_comida,
  public.registros_agua,
  public.registros_peso,
  public.cuotas_analisis_ia
from anon, public;

grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.perfiles,
  public.comidas,
  public.alimentos_comida,
  public.registros_agua,
  public.registros_peso,
  public.cuotas_analisis_ia
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.perfiles enable row level security;
alter table public.comidas enable row level security;
alter table public.alimentos_comida enable row level security;
alter table public.registros_agua enable row level security;
alter table public.registros_peso enable row level security;
alter table public.cuotas_analisis_ia enable row level security;

-- Políticas para perfiles
drop policy if exists "profiles_select_own" on public.perfiles;
create policy "profiles_select_own"
  on public.perfiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.perfiles;
create policy "profiles_insert_own"
  on public.perfiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.perfiles;
create policy "profiles_update_own"
  on public.perfiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.perfiles;
create policy "profiles_delete_own"
  on public.perfiles for delete
  to authenticated
  using ((select auth.uid()) = id);

-- Políticas para comidas
drop policy if exists "meals_select_own" on public.comidas;
create policy "meals_select_own"
  on public.comidas for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "meals_insert_own" on public.comidas;
create policy "meals_insert_own"
  on public.comidas for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "meals_update_own" on public.comidas;
create policy "meals_update_own"
  on public.comidas for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "meals_delete_own" on public.comidas;
create policy "meals_delete_own"
  on public.comidas for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para alimentos_comida
drop policy if exists "meal_items_select_own" on public.alimentos_comida;
create policy "meal_items_select_own"
  on public.alimentos_comida for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "meal_items_insert_own" on public.alimentos_comida;
create policy "meal_items_insert_own"
  on public.alimentos_comida for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.comidas m
      where m.id = meal_id
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "meal_items_update_own" on public.alimentos_comida;
create policy "meal_items_update_own"
  on public.alimentos_comida for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.comidas m
      where m.id = meal_id
        and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "meal_items_delete_own" on public.alimentos_comida;
create policy "meal_items_delete_own"
  on public.alimentos_comida for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para registros_agua
drop policy if exists "water_logs_select_own" on public.registros_agua;
create policy "water_logs_select_own"
  on public.registros_agua for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "water_logs_insert_own" on public.registros_agua;
create policy "water_logs_insert_own"
  on public.registros_agua for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "water_logs_update_own" on public.registros_agua;
create policy "water_logs_update_own"
  on public.registros_agua for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "water_logs_delete_own" on public.registros_agua;
create policy "water_logs_delete_own"
  on public.registros_agua for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para registros_peso
drop policy if exists "weight_logs_select_own" on public.registros_peso;
create policy "weight_logs_select_own"
  on public.registros_peso for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "weight_logs_insert_own" on public.registros_peso;
create policy "weight_logs_insert_own"
  on public.registros_peso for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "weight_logs_update_own" on public.registros_peso;
create policy "weight_logs_update_own"
  on public.registros_peso for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "weight_logs_delete_own" on public.registros_peso;
create policy "weight_logs_delete_own"
  on public.registros_peso for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Políticas para cuotas_analisis_ia
drop policy if exists "ai_quota_select_own" on public.cuotas_analisis_ia;
create policy "ai_quota_select_own"
  on public.cuotas_analisis_ia for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "ai_quota_insert_own" on public.cuotas_analisis_ia;
create policy "ai_quota_insert_own"
  on public.cuotas_analisis_ia for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "ai_quota_delete_own" on public.cuotas_analisis_ia;
create policy "ai_quota_delete_own"
  on public.cuotas_analisis_ia for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- Funciones RPC Transaccionales (Atomicidad Comidas + Rate Limiting IA)
-- ============================================================================

-- Inserta comida + alimentos_comida en una sola transacción atómica respetando RLS
create or replace function public.create_meal_with_items(
  p_logged_date date,
  p_meal_type text,
  p_title text,
  p_user_notes text,
  p_image_path text,
  p_ai_confidence text,
  p_ai_notes text,
  p_items jsonb
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_meal_id bigint;
  v_total_cal integer := 0;
  v_total_prot numeric(7, 1) := 0;
  v_total_carbs numeric(7, 1) := 0;
  v_total_fat numeric(7, 1) := 0;
begin
  if v_user_id is null then
    raise exception 'No autenticado';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La comida debe incluir al menos un alimento';
  end if;

  select
    coalesce(round(sum(greatest(0, coalesce((elem->>'calories')::numeric, 0))))::integer, 0),
    coalesce(round(sum(greatest(0, coalesce((elem->>'protein_g')::numeric, 0))), 1), 0),
    coalesce(round(sum(greatest(0, coalesce((elem->>'carbs_g')::numeric, 0))), 1), 0),
    coalesce(round(sum(greatest(0, coalesce((elem->>'fat_g')::numeric, 0))), 1), 0)
  into v_total_cal, v_total_prot, v_total_carbs, v_total_fat
  from jsonb_array_elements(p_items) as elem;

  insert into public.comidas (
    user_id,
    logged_date,
    meal_type,
    title,
    user_notes,
    image_path,
    total_calories,
    total_protein_g,
    total_carbs_g,
    total_fat_g,
    ai_confidence,
    ai_notes
  )
  values (
    v_user_id,
    coalesce(p_logged_date, current_date),
    p_meal_type,
    coalesce(nullif(trim(p_title), ''), 'Comida registrada'),
    nullif(trim(coalesce(p_user_notes, '')), ''),
    p_image_path,
    v_total_cal,
    v_total_prot,
    v_total_carbs,
    v_total_fat,
    p_ai_confidence,
    nullif(trim(coalesce(p_ai_notes, '')), '')
  )
  returning id into v_meal_id;

  insert into public.alimentos_comida (
    meal_id,
    user_id,
    name,
    portion_label,
    grams,
    calories,
    protein_g,
    carbs_g,
    fat_g
  )
  select
    v_meal_id,
    v_user_id,
    coalesce(nullif(trim(elem->>'name'), ''), 'Alimento'),
    coalesce(nullif(trim(elem->>'portion_label'), ''), '1 porción'),
    round(greatest(0, coalesce((elem->>'grams')::numeric, 0)), 1),
    round(greatest(0, coalesce((elem->>'calories')::numeric, 0)))::integer,
    round(greatest(0, coalesce((elem->>'protein_g')::numeric, 0)), 1),
    round(greatest(0, coalesce((elem->>'carbs_g')::numeric, 0)), 1),
    round(greatest(0, coalesce((elem->>'fat_g')::numeric, 0)), 1)
  from jsonb_array_elements(p_items) as elem;

  return v_meal_id;
end;
$$;

grant execute on function public.create_meal_with_items(
  date, text, text, text, text, text, text, jsonb
) to authenticated;

-- Verifica y consume cuota de análisis de IA por minuto y por día
create or replace function public.consume_ai_analysis_quota(
  p_daily_limit integer default 30,
  p_minute_limit integer default 6
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_minute_count integer;
  v_daily_count integer;
begin
  if v_user_id is null then
    return jsonb_build_object('allowed', false, 'reason', 'UNAUTHENTICATED', 'remaining_daily', 0);
  end if;

  -- Limpieza oportunista de registros antiguos (> 48h) del propio usuario
  delete from public.cuotas_analisis_ia
  where user_id = v_user_id
    and created_at < (now() - interval '48 hours');

  select count(*)
  into v_minute_count
  from public.cuotas_analisis_ia
  where user_id = v_user_id
    and created_at >= (now() - interval '1 minute');

  if v_minute_count >= p_minute_limit then
    return jsonb_build_object('allowed', false, 'reason', 'MINUTE_LIMIT', 'remaining_daily', 0);
  end if;

  select count(*)
  into v_daily_count
  from public.cuotas_analisis_ia
  where user_id = v_user_id
    and created_at >= (now() - interval '24 hours');

  if v_daily_count >= p_daily_limit then
    return jsonb_build_object('allowed', false, 'reason', 'DAILY_LIMIT', 'remaining_daily', 0);
  end if;

  insert into public.cuotas_analisis_ia (user_id)
  values (v_user_id);

  return jsonb_build_object(
    'allowed', true,
    'reason', 'OK',
    'remaining_daily', greatest(0, p_daily_limit - v_daily_count - 1)
  );
end;
$$;

grant execute on function public.consume_ai_analysis_quota(integer, integer) to authenticated;

-- ============================================================================
-- Supabase Storage: Bucket privado para fotos comprimidas de comidas
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'meal-photos',
  'meal-photos',
  false,
  2097152,
  array['image/jpeg', 'image/webp', 'image/png']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "meal_photos_select_own" on storage.objects;
create policy "meal_photos_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.jwt()->>'sub')
  );

drop policy if exists "meal_photos_insert_own" on storage.objects;
create policy "meal_photos_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.jwt()->>'sub')
  );

drop policy if exists "meal_photos_update_own" on storage.objects;
create policy "meal_photos_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.jwt()->>'sub')
  )
  with check (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.jwt()->>'sub')
  );

drop policy if exists "meal_photos_delete_own" on storage.objects;
create policy "meal_photos_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'meal-photos'
    and (storage.foldername(name))[1] = (select auth.jwt()->>'sub')
  );

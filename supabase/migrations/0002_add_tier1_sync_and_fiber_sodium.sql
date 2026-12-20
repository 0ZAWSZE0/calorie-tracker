-- Incremental migration for Supabase project calorie-tracker (hucdkfkgkauaokiynbau)
-- 1) Adds optional fiber_g and sodium_mg columns to meals, favorite_foods, and saved_combo_items.
-- 2) Adds normalized tables for Tier 1 entities: custom_foods, body_measurements, and day_macro_modes.
-- Follows strict owner-only RLS for authenticated users (no anon/public access).

alter table public.meals
  add column if not exists fiber_g numeric(5,1) check (fiber_g is null or (fiber_g >= 0 and fiber_g <= 200)),
  add column if not exists sodium_mg integer check (sodium_mg is null or (sodium_mg >= 0 and sodium_mg <= 20000));

alter table public.favorite_foods
  add column if not exists fiber_g numeric(5,1) check (fiber_g is null or (fiber_g >= 0 and fiber_g <= 200)),
  add column if not exists sodium_mg integer check (sodium_mg is null or (sodium_mg >= 0 and sodium_mg <= 20000));

alter table public.saved_combo_items
  add column if not exists fiber_g numeric(5,1) check (fiber_g is null or (fiber_g >= 0 and fiber_g <= 200)),
  add column if not exists sodium_mg integer check (sodium_mg is null or (sodium_mg >= 0 and sodium_mg <= 20000));

create table public.custom_foods (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  serving_label text not null default '1 serving' check (char_length(trim(serving_label)) between 1 and 60),
  default_serving_g integer not null default 100 check (default_serving_g between 1 and 3000),
  category text not null check (category in ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  calories_per_100g integer not null check (calories_per_100g between 0 and 1000),
  protein_per_100g numeric(5,1) not null default 0 check (protein_per_100g between 0 and 100),
  carbs_per_100g numeric(5,1) not null default 0 check (carbs_per_100g between 0 and 100),
  fat_per_100g numeric(5,1) not null default 0 check (fat_per_100g between 0 and 100),
  is_recipe boolean not null default false,
  servings integer check (servings is null or servings >= 1),
  ingredients jsonb check (ingredients is null or jsonb_typeof(ingredients) = 'array'),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.body_measurements (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  waist_cm numeric(5,1) check (waist_cm is null or waist_cm between 15 and 250),
  hip_cm numeric(5,1) check (hip_cm is null or hip_cm between 15 and 250),
  chest_cm numeric(5,1) check (chest_cm is null or chest_cm between 15 and 250),
  thigh_cm numeric(5,1) check (thigh_cm is null or thigh_cm between 15 and 250),
  arm_cm numeric(5,1) check (arm_cm is null or arm_cm between 15 and 250),
  body_fat_pct numeric(4,1) check (body_fat_pct is null or body_fat_pct between 3 and 70),
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_date)
);

create trigger body_measurements_set_updated_at
  before update on public.body_measurements
  for each row execute function public.set_updated_at();

create table public.day_macro_modes (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  mode text not null check (mode in ('rest', 'training')),
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_date)
);

create trigger day_macro_modes_set_updated_at
  before update on public.day_macro_modes
  for each row execute function public.set_updated_at();

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'custom_foods',
    'body_measurements',
    'day_macro_modes'
  ]
  loop
    execute format('revoke all on public.%I from anon, public', tbl);
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format('alter table public.%I enable row level security', tbl);

    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      tbl || '_select_own',
      tbl
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      tbl || '_insert_own',
      tbl
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      tbl || '_update_own',
      tbl
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)',
      tbl || '_delete_own',
      tbl
    );
  end loop;
end;
$$;

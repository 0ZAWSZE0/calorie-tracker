-- Applied to Supabase project calorie-tracker (hucdkfkgkauaokiynbau)
-- Normalized relational schema with strict owner-only RLS for authenticated users.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  goal_kcal integer not null default 2000 check (goal_kcal between 200 and 10000),
  planned_goal_type text not null default '' check (planned_goal_type in ('', 'loseFast', 'loseMild', 'maintain', 'gainMild', 'gainFast')),
  profile_sex text check (profile_sex is null or profile_sex in ('male', 'female')),
  profile_age integer check (profile_age is null or profile_age between 15 and 100),
  profile_height_cm numeric(5,1) check (profile_height_cm is null or profile_height_cm between 100 and 250),
  profile_weight_kg numeric(5,1) check (profile_weight_kg is null or profile_weight_kg between 30 and 250),
  profile_activity text check (profile_activity is null or profile_activity in ('sedentary', 'light', 'moderate', 'active', 'extra')),
  profile_goal text check (profile_goal is null or profile_goal in ('loseFast', 'loseMild', 'maintain', 'gainMild', 'gainFast')),
  target_weight_kg numeric(5,1) check (target_weight_kg is null or target_weight_kg between 30 and 250),
  water_goal_ml integer not null default 2000 check (water_goal_ml between 500 and 6000),
  fasting_protocol text not null default '16:8' check (fasting_protocol in ('14:10', '16:8', '18:6', '20:4')),
  fasting_started_at timestamptz,
  fasting_completed_count integer not null default 0 check (fasting_completed_count >= 0),
  language text not null default 'en' check (language in ('en', 'zh-CN')),
  updated_at timestamptz not null default now()
);

create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

create table public.daily_goals (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  goal_kcal integer not null check (goal_kcal between 200 and 10000),
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_date)
);

create trigger daily_goals_set_updated_at
  before update on public.daily_goals
  for each row execute function public.set_updated_at();

create table public.meals (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  entry_date date not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  calories integer not null check (calories between 1 and 5000),
  category text not null check (category in ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  protein_g numeric(5,1) check (protein_g is null or (protein_g >= 0 and protein_g <= 1000)),
  carbs_g numeric(5,1) check (carbs_g is null or (carbs_g >= 0 and carbs_g <= 1000)),
  fat_g numeric(5,1) check (fat_g is null or (fat_g >= 0 and fat_g <= 1000)),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index meals_user_date_idx on public.meals (user_id, entry_date);

create table public.weights (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  weight_kg numeric(5,1) not null check (weight_kg between 30 and 250),
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_date)
);

create trigger weights_set_updated_at
  before update on public.weights
  for each row execute function public.set_updated_at();

create table public.exercises (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  entry_date date not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  minutes integer not null check (minutes between 1 and 600),
  calories_burned integer not null check (calories_burned between 1 and 4000),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index exercises_user_date_idx on public.exercises (user_id, entry_date);

create table public.water_logs (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_date date not null,
  amount_ml integer not null check (amount_ml between 1 and 10000),
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_date)
);

create trigger water_logs_set_updated_at
  before update on public.water_logs
  for each row execute function public.set_updated_at();

create table public.favorite_foods (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  calories integer not null check (calories between 1 and 5000),
  category text not null check (category in ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  protein_g numeric(5,1) check (protein_g is null or (protein_g >= 0 and protein_g <= 1000)),
  carbs_g numeric(5,1) check (carbs_g is null or (carbs_g >= 0 and carbs_g <= 1000)),
  fat_g numeric(5,1) check (fat_g is null or (fat_g >= 0 and fat_g <= 1000)),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.saved_combos (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  name text not null check (char_length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.saved_combo_items (
  user_id uuid not null,
  combo_id text not null,
  position integer not null check (position >= 0),
  name text not null check (char_length(trim(name)) between 1 and 120),
  calories integer not null check (calories between 1 and 5000),
  category text not null check (category in ('Breakfast', 'Lunch', 'Dinner', 'Snack')),
  protein_g numeric(5,1) check (protein_g is null or (protein_g >= 0 and protein_g <= 1000)),
  carbs_g numeric(5,1) check (carbs_g is null or (carbs_g >= 0 and carbs_g <= 1000)),
  fat_g numeric(5,1) check (fat_g is null or (fat_g >= 0 and fat_g <= 1000)),
  primary key (user_id, combo_id, position),
  foreign key (user_id, combo_id) references public.saved_combos (user_id, id) on delete cascade
);

do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'user_settings',
    'daily_goals',
    'meals',
    'weights',
    'exercises',
    'water_logs',
    'favorite_foods',
    'saved_combos',
    'saved_combo_items'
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

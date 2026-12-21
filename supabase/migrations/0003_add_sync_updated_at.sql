-- Adds updated_at columns and triggers for per-record conflict-aware sync
-- on tables that previously only stored created_at.

alter table public.meals
  add column if not exists updated_at timestamptz not null default now();

alter table public.exercises
  add column if not exists updated_at timestamptz not null default now();

alter table public.favorite_foods
  add column if not exists updated_at timestamptz not null default now();

alter table public.saved_combos
  add column if not exists updated_at timestamptz not null default now();

alter table public.custom_foods
  add column if not exists updated_at timestamptz not null default now();

create trigger meals_set_updated_at
  before update on public.meals
  for each row execute function public.set_updated_at();

create trigger exercises_set_updated_at
  before update on public.exercises
  for each row execute function public.set_updated_at();

create trigger favorite_foods_set_updated_at
  before update on public.favorite_foods
  for each row execute function public.set_updated_at();

create trigger saved_combos_set_updated_at
  before update on public.saved_combos
  for each row execute function public.set_updated_at();

create trigger custom_foods_set_updated_at
  before update on public.custom_foods
  for each row execute function public.set_updated_at();

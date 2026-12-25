-- Adds explicit exercise calorie eat-back preference on user_settings
-- and optional per-100g fiber/sodium columns on custom_foods.

alter table public.user_settings
  add column if not exists eat_back_exercise_calories boolean not null default false;

alter table public.custom_foods
  add column if not exists fiber_per_100g numeric(5,1) check (fiber_per_100g is null or (fiber_per_100g >= 0 and fiber_per_100g <= 200)),
  add column if not exists sodium_mg_per_100g integer check (sodium_mg_per_100g is null or (sodium_mg_per_100g >= 0 and sodium_mg_per_100g <= 20000));

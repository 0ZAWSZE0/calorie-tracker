-- Adds unit system preference, theme mode, adaptive TDEE check-in date,
-- and fasting session history array on user_settings.

alter table public.user_settings
  add column if not exists unit_system text not null default 'metric' check (unit_system in ('metric', 'imperial')),
  add column if not exists theme_mode text not null default 'system' check (theme_mode in ('system', 'light', 'dark')),
  add column if not exists last_adaptive_checkin_date date,
  add column if not exists fasting_history jsonb not null default '[]'::jsonb check (jsonb_typeof(fasting_history) = 'array');

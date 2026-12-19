import type { MealCategory } from "../types/tracker";

export const COLORS = {
  bg: "#F4F7F5",
  surface: "#FFFFFF",
  surfaceMuted: "#F8FAF9",
  text: "#1B2420",
  muted: "#5B6962",
  border: "#DCE4DF",
  accent: "#1F7A55",
  accentPressed: "#186244",
  accentSoft: "#EAF5EF",
  accentBorder: "#B7DECB",
  danger: "#C0392B",
  dangerBg: "#FDF2F1",
  dangerBorder: "#E8B8B3",
  warning: "#D97706",
  infoBg: "#EEF6FF",
  infoBorder: "#C9DFF8",
  infoText: "#1D4ED8",
  starActive: "#D97706",
  starBg: "#FEF3C7",
  trackBg: "#E8EEEA",
} as const;

export const CATEGORY_COLORS: Record<MealCategory, { bg: string; text: string }> = {
  Breakfast: { bg: "#FEF3C7", text: "#92400E" },
  Lunch: { bg: "#DCFCE7", text: "#166534" },
  Dinner: { bg: "#DBEAFE", text: "#1E40AF" },
  Snack: { bg: "#F3E8FF", text: "#6B21A8" },
};

export const MACRO_COLORS = {
  protein: { bar: "#2563EB", bg: "#EFF6FF", text: "#1D4ED8" },
  carbs: { bar: "#D97706", bg: "#FFFBEB", text: "#B45309" },
  fat: { bar: "#7C3AED", bg: "#F5F3FF", text: "#6D28D9" },
} as const;

export const WATER_COLORS = {
  primary: "#0284C7",
  pressed: "#0369A1",
  bg: "#F0F9FF",
  border: "#BAE6FD",
} as const;

export const RADII = {
  sm: 8,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

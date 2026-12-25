import type { MealCategory } from "../types/tracker";

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accentPressed: string;
  accentSoft: string;
  accentStrongText: string;
  accentBorder: string;
  danger: string;
  dangerBg: string;
  dangerBorder: string;
  warning: string;
  warningBg: string;
  warningBorder: string;
  warningText: string;
  warningStrongText: string;
  infoBg: string;
  infoBorder: string;
  infoText: string;
  purpleBg: string;
  purpleBorder: string;
  purpleText: string;
  starActive: string;
  starBg: string;
  trackBg: string;
  pressedBg: string;
  accentPressedBg: string;
  backdrop: string;
  onAccent: string;
  cardShadow: string;
  chartGrid: string;
  toastBg: string;
  toastText: string;
  toastBtnBg: string;
  toastAccent: string;
  favoriteChipBg: string;
  favoriteChipBorder: string;
  waterPressedBg: string;
  dangerPressedBg: string;
  purplePressedBg: string;
  warningPressedBg: string;
  dotEmpty: string;
}

export interface AppTheme {
  isDark: boolean;
  colors: ThemeColors;
  categoryColors: Record<MealCategory, { bg: string; text: string }>;
  macroColors: {
    protein: { bar: string; bg: string; text: string };
    carbs: { bar: string; bg: string; text: string };
    fat: { bar: string; bg: string; text: string };
  };
  waterColors: {
    primary: string;
    pressed: string;
    bg: string;
    border: string;
  };
}

export const LIGHT_THEME: AppTheme = {
  isDark: false,
  colors: {
    bg: "#F4F7F5",
    surface: "#FFFFFF",
    surfaceMuted: "#F8FAF9",
    text: "#1B2420",
    muted: "#5B6962",
    border: "#DCE4DF",
    accent: "#1F7A55",
    accentPressed: "#186244",
    accentSoft: "#EAF5EF",
    accentStrongText: "#155C3F",
    accentBorder: "#B7DECB",
    danger: "#C0392B",
    dangerBg: "#FDF2F1",
    dangerBorder: "#E8B8B3",
    warning: "#D97706",
    warningBg: "#FFFBEB",
    warningBorder: "#FDE68A",
    warningText: "#B45309",
    warningStrongText: "#92400E",
    infoBg: "#EEF6FF",
    infoBorder: "#C9DFF8",
    infoText: "#1D4ED8",
    purpleBg: "#F5F3FF",
    purpleBorder: "#DDD6FE",
    purpleText: "#6D28D9",
    starActive: "#D97706",
    starBg: "#FEF3C7",
    trackBg: "#E8EEEA",
    pressedBg: "#E5ECE8",
    accentPressedBg: "#D5EDE0",
    backdrop: "rgba(27, 36, 32, 0.45)",
    onAccent: "#FFFFFF",
    cardShadow: "#1B2420",
    chartGrid: "#E1E8E4",
    toastBg: "#1B2420",
    toastText: "#FFFFFF",
    toastBtnBg: "#26332D",
    toastAccent: "#6EE7B7",
    favoriteChipBg: "#FFFDF5",
    favoriteChipBorder: "#F3D999",
    waterPressedBg: "#E0F2FE",
    dangerPressedBg: "#F9DFDC",
    purplePressedBg: "#EDE9FE",
    warningPressedBg: "#FEF3C7",
    dotEmpty: "#CDD6D1",
  },
  categoryColors: {
    Breakfast: { bg: "#FEF3C7", text: "#92400E" },
    Lunch: { bg: "#DCFCE7", text: "#166534" },
    Dinner: { bg: "#DBEAFE", text: "#1E40AF" },
    Snack: { bg: "#F3E8FF", text: "#6B21A8" },
  },
  macroColors: {
    protein: { bar: "#2563EB", bg: "#EFF6FF", text: "#1D4ED8" },
    carbs: { bar: "#D97706", bg: "#FFFBEB", text: "#B45309" },
    fat: { bar: "#7C3AED", bg: "#F5F3FF", text: "#6D28D9" },
  },
  waterColors: {
    primary: "#0284C7",
    pressed: "#0369A1",
    bg: "#F0F9FF",
    border: "#BAE6FD",
  },
};

export const DARK_THEME: AppTheme = {
  isDark: true,
  colors: {
    bg: "#0F1512",
    surface: "#17201B",
    surfaceMuted: "#1E2923",
    text: "#EDF3EF",
    muted: "#9AA8A0",
    border: "#2B3A32",
    accent: "#2BA373",
    accentPressed: "#238A61",
    accentSoft: "#163024",
    accentStrongText: "#6EE7B7",
    accentBorder: "#265942",
    danger: "#F87171",
    dangerBg: "#331919",
    dangerBorder: "#662C2C",
    warning: "#F59E0B",
    warningBg: "#2E2411",
    warningBorder: "#5E471B",
    warningText: "#FCD34D",
    warningStrongText: "#FDE68A",
    infoBg: "#15253A",
    infoBorder: "#28466C",
    infoText: "#7CB3FA",
    purpleBg: "#261C3B",
    purpleBorder: "#4A3670",
    purpleText: "#C4B5FD",
    starActive: "#F59E0B",
    starBg: "#3A2C12",
    trackBg: "#26332D",
    pressedBg: "#24312B",
    accentPressedBg: "#1E4232",
    backdrop: "rgba(0, 0, 0, 0.65)",
    onAccent: "#FFFFFF",
    cardShadow: "#000000",
    chartGrid: "#28362F",
    toastBg: "#223029",
    toastText: "#EDF3EF",
    toastBtnBg: "#2D3F36",
    toastAccent: "#6EE7B7",
    favoriteChipBg: "#2B2415",
    favoriteChipBorder: "#5C4A22",
    waterPressedBg: "#153245",
    dangerPressedBg: "#452121",
    purplePressedBg: "#32244D",
    warningPressedBg: "#3B2F15",
    dotEmpty: "#4B5B53",
  },
  categoryColors: {
    Breakfast: { bg: "#3B2C12", text: "#FCD34D" },
    Lunch: { bg: "#153423", text: "#6EE7B7" },
    Dinner: { bg: "#172C47", text: "#93C5FD" },
    Snack: { bg: "#2E1E42", text: "#D8B4FE" },
  },
  macroColors: {
    protein: { bar: "#3B82F6", bg: "#15253A", text: "#93C5FD" },
    carbs: { bar: "#F59E0B", bg: "#2E2411", text: "#FCD34D" },
    fat: { bar: "#A78BFA", bg: "#261C3B", text: "#C4B5FD" },
  },
  waterColors: {
    primary: "#38BDF8",
    pressed: "#0EA5E9",
    bg: "#122A3A",
    border: "#1E4C6A",
  },
};

// Backwards-compatible default exports for light theme tokens.
export const COLORS = LIGHT_THEME.colors;
export const CATEGORY_COLORS = LIGHT_THEME.categoryColors;
export const MACRO_COLORS = LIGHT_THEME.macroColors;
export const WATER_COLORS = LIGHT_THEME.waterColors;

export const RADII = {
  sm: 8,
  md: 10,
  lg: 14,
  pill: 999,
} as const;

import React, { createContext, useContext, useMemo } from "react";
import { useColorScheme } from "react-native";
import { DARK_THEME, LIGHT_THEME, type AppTheme } from "../constants/theme";
import type { ThemeMode } from "../types/tracker";
import { useTracker } from "./TrackerContext";

interface ThemeContextValue {
  theme: AppTheme;
  colors: AppTheme["colors"];
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const { state, setThemeMode } = useTracker();
  const systemScheme = useColorScheme();
  const themeMode = state.themeMode;

  const value = useMemo<ThemeContextValue>(() => {
    const resolvedDark =
      themeMode === "dark" || (themeMode === "system" && systemScheme === "dark");
    const theme = resolvedDark ? DARK_THEME : LIGHT_THEME;
    return {
      theme,
      colors: theme.colors,
      isDark: resolvedDark,
      themeMode,
      setThemeMode,
    };
  }, [themeMode, systemScheme, setThemeMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: LIGHT_THEME,
      colors: LIGHT_THEME.colors,
      isDark: false,
      themeMode: "system",
      setThemeMode: () => {},
    };
  }
  return ctx;
}

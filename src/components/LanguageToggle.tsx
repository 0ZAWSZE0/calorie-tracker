import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";

export function LanguageToggle() {
  const { language, setLanguage, t } = useTracker();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const nextLanguage = language === "en" ? "zh-CN" : "en";
  const label = language === "en" ? "EN / 中文" : "中文 / EN";

  return (
    <Pressable
      onPress={() => setLanguage(nextLanguage)}
      accessibilityRole="button"
      accessibilityLabel={t("languageLabel")}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    button: {
      minHeight: 34,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    pressed: {
      backgroundColor: colors.pressedBg,
    },
    text: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
    },
  });

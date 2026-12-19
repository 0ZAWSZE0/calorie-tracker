import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";

export function LanguageToggle() {
  const { language, setLanguage, t } = useTracker();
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

const styles = StyleSheet.create({
  button: {
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  pressed: {
    backgroundColor: "#E5ECE8",
  },
  text: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
});

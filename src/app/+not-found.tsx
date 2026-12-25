import { Link, Stack } from "expo-router";
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";

export default function NotFoundScreen() {
  const { t } = useTracker();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <>
      <Stack.Screen options={{ title: t("appTitle") }} />
      <View style={styles.container}>
        <Text style={styles.title}>{t("appTitle")}</Text>
        <Link href="/" style={styles.link}>
          {t("tabToday")}
        </Link>
      </View>
    </>
  );
}

const createStyles = ({ colors, macroColors, waterColors }: AppTheme) => StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    backgroundColor: colors.bg,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  link: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: "600",
    color: colors.accent,
  },
});

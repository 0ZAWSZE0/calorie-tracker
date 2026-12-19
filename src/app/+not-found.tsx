import { Link, Stack } from "expo-router";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";

export default function NotFoundScreen() {
  const { t } = useTracker();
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    backgroundColor: COLORS.bg,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
  },
  link: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.accent,
  },
});

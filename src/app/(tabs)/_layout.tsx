import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LanguageToggle } from "../../components/LanguageToggle";
import { useTheme } from "../../context/ThemeContext";
import { useTracker } from "../../context/TrackerContext";

export default function TabLayout() {
  const { t } = useTracker();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 62 + bottomPadding,
          paddingBottom: bottomPadding,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          lineHeight: 14,
          marginBottom: 2,
        },
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTitleStyle: {
          color: colors.text,
          fontSize: 17,
          fontWeight: "700",
        },
        headerShadowVisible: false,
        headerRight: () => <LanguageToggle />,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabToday"),
          headerTitle: t("appTitle"),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "pie-chart" : "pie-chart-outline"}
              size={22}
              color={typeof color === "string" ? color : colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: t("tabCalendar"),
          headerTitle: t("calendarHeading"),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "calendar" : "calendar-outline"}
              size={22}
              color={typeof color === "string" ? color : colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="weight"
        options={{
          title: t("tabWeight"),
          headerTitle: t("weightHeading"),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "trending-up" : "trending-up-outline"}
              size={22}
              color={typeof color === "string" ? color : colors.accent}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: t("tabPlan"),
          headerTitle: t("plannerHeading"),
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? "options" : "options-outline"}
              size={22}
              color={typeof color === "string" ? color : colors.accent}
            />
          ),
        }}
      />
    </Tabs>
  );
}

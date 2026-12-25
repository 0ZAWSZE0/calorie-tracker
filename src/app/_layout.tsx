import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { MajorUpdateModal } from "../components/MajorUpdateModal";
import { COLORS } from "../constants/theme";
import { SyncProvider } from "../context/SyncContext";
import { TrackerProvider, useTracker } from "../context/TrackerContext";
import { UpdateProvider } from "../context/UpdateContext";

void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { isReady, state } = useTracker();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (isReady) {
      void SplashScreen.hideAsync().catch(() => {});
    }
  }, [isReady]);

  useEffect(() => {
    if (!isReady) return;
    const inOnboarding = segments[0] === "onboarding";
    if (!state.hasCompletedOnboarding && !inOnboarding) {
      router.replace("/onboarding");
    } else if (state.hasCompletedOnboarding && inOnboarding) {
      router.replace("/(tabs)");
    }
  }, [isReady, state.hasCompletedOnboarding, segments, router]);

  if (!isReady) {
    return null;
  }

  return (
    <UpdateProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: COLORS.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="onboarding"
          options={{ headerShown: false, animation: "fade" }}
        />
      </Stack>
      <MajorUpdateModal />
    </UpdateProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <TrackerProvider>
        <SyncProvider>
          <RootNavigator />
        </SyncProvider>
      </TrackerProvider>
    </SafeAreaProvider>
  );
}

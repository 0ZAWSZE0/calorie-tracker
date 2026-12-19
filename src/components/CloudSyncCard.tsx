import { Ionicons } from "@expo/vector-icons";
import type { Session } from "@supabase/supabase-js";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import { summarizeTrackerState } from "../lib/backup";
import { fetchCloudState, pushCloudState } from "../lib/cloudSync";
import { confirmAction } from "../lib/confirm";
import {
  isSupabaseConfigured,
  registerSupabaseAppStateListener,
  supabase,
} from "../lib/supabase";
import { AppCard } from "./AppCard";

function formatClockTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function CloudSyncCard() {
  const { language, setLanguage, state, importBackupState, t } = useTracker();
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [statusText, setStatusText] = useState("");
  const [lastSyncedTime, setLastSyncedTime] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const cleanupAppState = registerSupabaseAppStateListener();

    let active = true;
    void client.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session ?? null);
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      active = false;
      cleanupAppState();
      subscription.unsubscribe();
    };
  }, []);

  if (!isSupabaseConfigured || !supabase) {
    return (
      <AppCard>
        <View style={styles.titleRow}>
          <Ionicons name="cloud-offline-outline" size={18} color={COLORS.muted} />
          <Text style={styles.heading}>{t("cloudHeading")}</Text>
        </View>
        <Text style={styles.intro}>{t("cloudNotConfigured")}</Text>
      </AppCard>
    );
  }

  const client = supabase;

  const validateCredentials = (): boolean => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@") || password.length < 6) {
      setErrorText(t("errorCloudEmailPassword"));
      return false;
    }
    return true;
  };

  const handleSignIn = async () => {
    if (!validateCredentials()) return;
    setBusy(true);
    setErrorText("");
    setStatusText("");
    try {
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorText(error.message);
      } else {
        setPassword("");
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async () => {
    if (!validateCredentials()) return;
    setBusy(true);
    setErrorText("");
    setStatusText("");
    try {
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorText(error.message);
      } else if (!data.session) {
        setStatusText(t("cloudCheckEmailStatus"));
        setPassword("");
      } else {
        setPassword("");
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setErrorText("");
    setStatusText("");
    try {
      const { error } = await client.auth.signOut();
      if (error) {
        setErrorText(error.message);
      } else {
        setLastSyncedTime(null);
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePush = async () => {
    const userId = session?.user?.id;
    if (!userId) return;
    setBusy(true);
    setErrorText("");
    setStatusText("");
    try {
      await pushCloudState(client, userId, state, language);
      const summary = summarizeTrackerState(state);
      setLastSyncedTime(formatClockTime(new Date()));
      setStatusText(
        t("cloudPushedStatus", { meals: summary.mealCount, weights: summary.weightCount })
      );
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePull = async () => {
    const userId = session?.user?.id;
    if (!userId) return;
    const confirmed = await confirmAction(
      t("confirmCloudPullTitle"),
      t("confirmCloudPullBody"),
      t("cloudPullButton"),
      t("cancelButton")
    );
    if (!confirmed) return;

    setBusy(true);
    setErrorText("");
    setStatusText("");
    try {
      const result = await fetchCloudState(client, userId);
      if (!result.hasCloudData) {
        setStatusText(t("cloudEmptyRemoteStatus"));
        return;
      }
      importBackupState(result.state);
      if (result.language) {
        setLanguage(result.language);
      }
      const summary = summarizeTrackerState(result.state);
      setLastSyncedTime(formatClockTime(new Date()));
      setStatusText(
        t("cloudPulledStatus", { meals: summary.mealCount, weights: summary.weightCount })
      );
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppCard>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons
            name={session ? "cloud-done-outline" : "cloud-outline"}
            size={18}
            color={session ? COLORS.accent : COLORS.infoText}
          />
          <Text style={styles.heading}>{t("cloudHeading")}</Text>
        </View>
        {lastSyncedTime ? (
          <Text style={styles.syncMeta}>{t("cloudLastSynced", { time: lastSyncedTime })}</Text>
        ) : null}
      </View>

      <Text style={styles.intro}>{t("cloudSubtitle")}</Text>

      {!session ? (
        <View style={styles.formStack}>
          <View style={styles.field}>
            <Text style={styles.label}>{t("cloudEmailLabel")}</Text>
            <TextInput
              value={email}
              onChangeText={(val) => {
                setEmail(val);
                if (errorText) setErrorText("");
              }}
              placeholder={t("cloudEmailPlaceholder")}
              placeholderTextColor={COLORS.muted}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={styles.input}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.label}>{t("cloudPasswordLabel")}</Text>
            <TextInput
              value={password}
              onChangeText={(val) => {
                setPassword(val);
                if (errorText) setErrorText("");
              }}
              placeholder={t("cloudPasswordPlaceholder")}
              placeholderTextColor={COLORS.muted}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={styles.input}
            />
          </View>
          <View style={styles.btnRow}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void handleSignIn()}
              style={({ pressed }) => [
                styles.btn,
                styles.primaryBtn,
                styles.flex1,
                busy && styles.btnDisabled,
                pressed && !busy && styles.primaryPressed,
              ]}
            >
              <Text style={styles.primaryText}>
                {busy ? t("cloudWorkingButton") : t("cloudSignInButton")}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void handleSignUp()}
              style={({ pressed }) => [
                styles.btn,
                styles.secondaryBtn,
                styles.flex1,
                busy && styles.btnDisabled,
                pressed && !busy && styles.secondaryPressed,
              ]}
            >
              <Text style={styles.secondaryText}>{t("cloudSignUpButton")}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.signedInStack}>
          <Text style={styles.accountText}>
            {t("cloudSignedInAs", { email: session.user.email ?? session.user.id })}
          </Text>
          <View style={styles.btnRow}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void handlePush()}
              style={({ pressed }) => [
                styles.btn,
                styles.primaryBtn,
                styles.flex1,
                busy && styles.btnDisabled,
                pressed && !busy && styles.primaryPressed,
              ]}
            >
              <Text style={styles.primaryText}>
                {busy ? t("cloudWorkingButton") : t("cloudPushButton")}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void handlePull()}
              style={({ pressed }) => [
                styles.btn,
                styles.secondaryBtn,
                styles.flex1,
                busy && styles.btnDisabled,
                pressed && !busy && styles.secondaryPressed,
              ]}
            >
              <Text style={styles.secondaryText}>{t("cloudPullButton")}</Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void handleSignOut()}
            style={({ pressed }) => [
              styles.btn,
              styles.signOutBtn,
              busy && styles.btnDisabled,
              pressed && !busy && styles.signOutPressed,
            ]}
          >
            <Text style={styles.signOutText}>{t("cloudSignOutButton")}</Text>
          </Pressable>
        </View>
      )}

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
      {statusText ? (
        <View style={styles.statusBanner}>
          <Text style={styles.statusText}>{statusText}</Text>
        </View>
      ) : null}
    </AppCard>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 6,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heading: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  syncMeta: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.accent,
  },
  intro: {
    fontSize: 13,
    color: COLORS.muted,
    marginBottom: 10,
  },
  formStack: {
    gap: 8,
  },
  signedInStack: {
    gap: 8,
  },
  accountText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  field: {
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  btnRow: {
    flexDirection: "row",
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  btn: {
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    justifyContent: "center",
    alignItems: "center",
  },
  btnDisabled: {
    opacity: 0.5,
  },
  primaryBtn: {
    backgroundColor: COLORS.accent,
  },
  primaryPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  secondaryPressed: {
    backgroundColor: "#E5ECE8",
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  signOutBtn: {
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    backgroundColor: "transparent",
  },
  signOutPressed: {
    backgroundColor: COLORS.dangerBg,
  },
  signOutText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.danger,
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: COLORS.danger,
  },
  statusBanner: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.accentSoft,
  },
  statusText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.accent,
  },
});

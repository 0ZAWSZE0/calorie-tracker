import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useSync } from "../context/SyncContext";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { summarizeTrackerState } from "../lib/backup";
import { confirmAction } from "../lib/confirm";
import { AppCard } from "./AppCard";

function formatClockTime(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function CloudSyncCard() {
  const { t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const {
    isConfigured,
    storageEngine,
    session,
    status,
    pendingChanges,
    lastSyncedAt,
    lastConflictCount,
    lastError,
    signIn,
    signUp,
    signOut,
    syncNow,
    forcePull,
  } = useSync();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [statusText, setStatusText] = useState("");

  const isWorking = busy || status === "syncing";
  const engineLabel =
    storageEngine === "sqlite" ? t("cloudStorageSqlite") : t("cloudStorageWeb");

  const statusBadge =
    status === "syncing"
      ? { label: t("cloudStatusSyncing"), style: styles.badgeInfo, text: styles.badgeInfoText }
      : pendingChanges
        ? { label: t("cloudStatusPending"), style: styles.badgeWarn, text: styles.badgeWarnText }
        : status === "synced"
          ? { label: t("cloudStatusSynced"), style: styles.badgeOk, text: styles.badgeOkText }
          : status === "error"
            ? { label: t("cloudStatusError"), style: styles.badgeErr, text: styles.badgeErrText }
            : { label: t("cloudStatusOffline"), style: styles.badgeMuted, text: styles.badgeMutedText };

  if (!isConfigured) {
    return (
      <AppCard>
        <View style={styles.headerRow}>
          <View style={styles.titleRow}>
            <Ionicons name="cloud-offline-outline" size={18} color={colors.muted} />
            <Text style={styles.heading}>{t("cloudHeading")}</Text>
          </View>
          <View style={styles.enginePill}>
            <Ionicons name="server-outline" size={12} color={colors.accent} />
            <Text style={styles.enginePillText}>{engineLabel}</Text>
          </View>
        </View>
        <Text style={styles.intro}>{t("cloudNotConfigured")}</Text>
      </AppCard>
    );
  }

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
      const res = await signIn(email, password);
      if (res.error) setErrorText(res.error);
      else setPassword("");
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
      const res = await signUp(email, password);
      if (res.error) {
        setErrorText(res.error);
      } else if (res.needsEmailConfirmation) {
        setStatusText(t("cloudCheckEmailStatus"));
        setPassword("");
      } else {
        setPassword("");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setErrorText("");
    setStatusText("");
    try {
      const res = await signOut();
      if (res.error) setErrorText(res.error);
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async () => {
    setBusy(true);
    setErrorText("");
    setStatusText("");
    try {
      const res = await syncNow();
      if (!res.ok) {
        if (res.error && res.error !== "offline") setErrorText(res.error);
        return;
      }
      if (res.state) {
        const summary = summarizeTrackerState(res.state);
        setStatusText(
          res.conflictCount > 0
            ? t("cloudSyncedConflicts", {
                meals: summary.mealCount,
                weights: summary.weightCount,
                conflicts: res.conflictCount,
              })
            : t("cloudPushedStatus", {
                meals: summary.mealCount,
                weights: summary.weightCount,
              })
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleForcePull = async () => {
    const confirmed = await confirmAction(
      t("confirmCloudPullTitle"),
      t("confirmCloudPullBody"),
      t("cloudForcePullButton"),
      t("cancelButton")
    );
    if (!confirmed) return;

    setBusy(true);
    setErrorText("");
    setStatusText("");
    try {
      const res = await forcePull();
      if (!res.ok) {
        if (res.error && res.error !== "offline") setErrorText(res.error);
        return;
      }
      if (res.emptyRemote) {
        setStatusText(t("cloudEmptyRemoteStatus"));
        return;
      }
      if (res.state) {
        const summary = summarizeTrackerState(res.state);
        setStatusText(
          t("cloudPulledStatus", { meals: summary.mealCount, weights: summary.weightCount })
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const shownError = errorText || lastError || "";

  return (
    <AppCard>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons
            name={session ? "cloud-done-outline" : "cloud-outline"}
            size={18}
            color={session ? colors.accent : colors.infoText}
          />
          <Text style={styles.heading}>{t("cloudHeading")}</Text>
        </View>
        <View style={styles.pillsRow}>
          <View style={styles.enginePill}>
            <Ionicons name="server-outline" size={11} color={colors.accent} />
            <Text style={styles.enginePillText}>{engineLabel}</Text>
          </View>
          <View style={[styles.statusPill, statusBadge.style]}>
            <Text style={[styles.statusPillText, statusBadge.text]}>{statusBadge.label}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.intro}>{t("cloudSubtitle")}</Text>
      <Text style={styles.autoNote}>{t("cloudAutoSyncNote")}</Text>

      {lastSyncedAt ? (
        <Text style={styles.syncMeta}>
          {t("cloudLastSynced", { time: formatClockTime(lastSyncedAt) })}
          {lastConflictCount > 0 ? ` · ${lastConflictCount} merged` : ""}
        </Text>
      ) : null}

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
              placeholderTextColor={colors.muted}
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
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={styles.input}
            />
          </View>
          <View style={styles.btnRow}>
            <Pressable
              accessibilityRole="button"
              disabled={isWorking}
              onPress={() => void handleSignIn()}
              style={({ pressed }) => [
                styles.btn,
                styles.primaryBtn,
                styles.flex1,
                isWorking && styles.btnDisabled,
                pressed && !isWorking && styles.primaryPressed,
              ]}
            >
              <Text style={styles.primaryText}>
                {isWorking ? t("cloudWorkingButton") : t("cloudSignInButton")}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isWorking}
              onPress={() => void handleSignUp()}
              style={({ pressed }) => [
                styles.btn,
                styles.secondaryBtn,
                styles.flex1,
                isWorking && styles.btnDisabled,
                pressed && !isWorking && styles.secondaryPressed,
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
              disabled={isWorking}
              onPress={() => void handleSyncNow()}
              style={({ pressed }) => [
                styles.btn,
                styles.primaryBtn,
                styles.flex1,
                isWorking && styles.btnDisabled,
                pressed && !isWorking && styles.primaryPressed,
              ]}
            >
              <Text style={styles.primaryText}>
                {isWorking ? t("cloudWorkingButton") : t("cloudSyncNowButton")}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={isWorking}
              onPress={() => void handleForcePull()}
              style={({ pressed }) => [
                styles.btn,
                styles.secondaryBtn,
                styles.flex1,
                isWorking && styles.btnDisabled,
                pressed && !isWorking && styles.secondaryPressed,
              ]}
            >
              <Text style={styles.secondaryText}>{t("cloudForcePullButton")}</Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={isWorking}
            onPress={() => void handleSignOut()}
            style={({ pressed }) => [
              styles.btn,
              styles.signOutBtn,
              isWorking && styles.btnDisabled,
              pressed && !isWorking && styles.signOutPressed,
            ]}
          >
            <Text style={styles.signOutText}>{t("cloudSignOutButton")}</Text>
          </Pressable>
        </View>
      )}

      {shownError ? <Text style={styles.errorText}>{shownError}</Text> : null}
      {statusText ? (
        <View style={styles.statusBanner}>
          <Text style={styles.statusText}>{statusText}</Text>
        </View>
      ) : null}
    </AppCard>
  );
}

const createStyles = ({ colors }: AppTheme) => StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 6,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pillsRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 5,
  },
  enginePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
  },
  enginePillText: {
    fontSize: 10,
    fontWeight: "700",
    color: colors.accent,
  },
  statusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADII.pill,
    borderWidth: 1,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "700",
  },
  badgeOk: { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder },
  badgeOkText: { color: colors.accent },
  badgeInfo: { backgroundColor: colors.infoBg, borderColor: colors.infoBorder },
  badgeInfoText: { color: colors.infoText },
  badgeWarn: { backgroundColor: colors.warningBg, borderColor: colors.warningBorder },
  badgeWarnText: { color: colors.warningText },
  badgeErr: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
  badgeErrText: { color: colors.danger },
  badgeMuted: { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
  badgeMutedText: { color: colors.muted },
  heading: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  intro: {
    fontSize: 13,
    color: colors.muted,
    marginBottom: 4,
  },
  autoNote: {
    fontSize: 11,
    color: colors.muted,
    marginBottom: 8,
    lineHeight: 15,
  },
  syncMeta: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.accent,
    marginBottom: 8,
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
    color: colors.text,
  },
  field: {
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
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
    backgroundColor: colors.accent,
  },
  primaryPressed: {
    backgroundColor: colors.accentPressed,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.onAccent,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  secondaryPressed: {
    backgroundColor: colors.pressedBg,
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  signOutBtn: {
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    backgroundColor: "transparent",
  },
  signOutPressed: {
    backgroundColor: colors.dangerBg,
  },
  signOutText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.danger,
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: colors.danger,
  },
  statusBanner: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    backgroundColor: colors.accentSoft,
  },
  statusText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.accent,
  },
});

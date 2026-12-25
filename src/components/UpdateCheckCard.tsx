import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { useAppUpdates } from "../context/UpdateContext";
import { AppCard } from "./AppCard";

export function UpdateCheckCard() {
  const { t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const {
    metadata,
    result,
    checking,
    downloading,
    lastCheckedTime,
    checkForUpdates,
    downloadUpdate,
    restartApp,
    openRelease,
  } = useAppUpdates();

  const busy = checking || downloading;

  return (
    <AppCard style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="refresh-circle-outline" size={18} color={colors.accent} />
          <Text style={styles.heading}>{t("updatesHeading")}</Text>
        </View>
        <View style={styles.versionBadge}>
          <Text style={styles.versionText}>
            {t("updatesCurrentVersion", { version: metadata.currentVersion })}
          </Text>
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaChip}>
          <Text style={styles.metaChipText}>
            {t(metadata.otaEnabled ? "updatesModeOta" : "updatesModeRelease")}
          </Text>
        </View>
        {metadata.channel ? (
          <View style={styles.metaChip}>
            <Text style={styles.metaChipText}>
              {t("updatesChannelBadge", { channel: metadata.channel })}
            </Text>
          </View>
        ) : null}
        {metadata.runtimeVersion ? (
          <View style={styles.metaChip}>
            <Text style={styles.metaChipText}>
              {t("updatesRuntimeBadge", { runtime: metadata.runtimeVersion })}
            </Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.noteText}>{t("updatesAutoCheckNote")}</Text>

      {!metadata.otaEnabled ? (
        <Text style={styles.noteText}>{t("updatesOtaNotConfiguredNote")}</Text>
      ) : null}

      {result ? (
        <View
          style={[
            styles.statusBox,
            result.status === "upToDate" && styles.statusSuccess,
            (result.status === "otaAvailable" ||
              result.status === "otaReady" ||
              result.status === "releaseAvailable") &&
              styles.statusInfo,
            result.status === "error" && styles.statusError,
          ]}
        >
          <Text
            style={[
              styles.statusText,
              result.status === "upToDate" && styles.statusSuccessText,
              (result.status === "otaAvailable" ||
                result.status === "otaReady" ||
                result.status === "releaseAvailable") &&
                styles.statusInfoText,
              result.status === "error" && styles.statusErrorText,
            ]}
          >
            {result.status === "upToDate"
              ? t(
                  result.source === "ota"
                    ? "updatesUpToDateOta"
                    : "updatesUpToDateRelease",
                  { version: result.currentVersion }
                )
              : result.status === "otaAvailable"
                ? t("updatesOtaAvailable")
                : result.status === "otaReady"
                  ? t("updatesOtaReady")
                  : result.status === "releaseAvailable"
                    ? t("updatesReleaseAvailable", {
                        latest: result.latestVersion,
                        current: result.currentVersion,
                      })
                    : result.status === "noRelease"
                      ? t("updatesNoReleasePublished", {
                          version: result.currentVersion,
                        })
                      : t("updatesErrorStatus", { message: result.message })}
          </Text>
          {result.status === "releaseAvailable" && result.notes ? (
            <Text style={styles.releaseNotes} numberOfLines={4}>
              {result.notes}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text style={styles.idleHint}>{t("updatesIdleHint")}</Text>
      )}

      <View style={styles.actionsRow}>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => void checkForUpdates({ manual: true })}
          style={({ pressed }) => [
            styles.primaryBtn,
            styles.flex1,
            busy && styles.btnDisabled,
            pressed && !busy && styles.primaryPressed,
          ]}
        >
          <Text style={styles.primaryText}>
            {t(checking ? "updatesCheckingButton" : "updatesCheckButton")}
          </Text>
        </Pressable>

        {result?.status === "otaAvailable" ? (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void downloadUpdate()}
            style={({ pressed }) => [
              styles.secondaryBtn,
              busy && styles.btnDisabled,
              pressed && !busy && styles.secondaryPressed,
            ]}
          >
            <Text style={styles.secondaryText}>
              {t(downloading ? "updatesDownloadingButton" : "updatesDownloadButton")}
            </Text>
          </Pressable>
        ) : null}

        {result?.status === "otaReady" ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void restartApp()}
            style={({ pressed }) => [
              styles.secondaryBtn,
              pressed && styles.secondaryPressed,
            ]}
          >
            <Text style={styles.secondaryText}>{t("updatesRestartButton")}</Text>
          </Pressable>
        ) : null}

        {result?.status === "releaseAvailable" ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void openRelease(result.releaseUrl)}
            style={({ pressed }) => [
              styles.secondaryBtn,
              pressed && styles.secondaryPressed,
            ]}
          >
            <Text style={styles.secondaryText}>{t("updatesOpenReleaseButton")}</Text>
          </Pressable>
        ) : null}
      </View>

      {lastCheckedTime ? (
        <Text style={styles.timestamp}>
          {t("updatesLastChecked", { time: lastCheckedTime })}
        </Text>
      ) : null}
    </AppCard>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    card: {
      paddingVertical: 11,
      gap: 8,
    },
    headerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    heading: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    versionBadge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    versionText: {
      fontSize: 11,
      fontWeight: "700",
      color: colors.muted,
    },
    metaRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
    },
    metaChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
    },
    metaChipText: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.muted,
    },
    noteText: {
      fontSize: 11,
      color: colors.muted,
      lineHeight: 16,
    },
    idleHint: {
      fontSize: 12,
      color: colors.muted,
    },
    statusBox: {
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      gap: 4,
    },
    statusSuccess: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accentBorder,
    },
    statusInfo: {
      backgroundColor: colors.infoBg,
      borderColor: colors.infoBorder,
    },
    statusError: {
      backgroundColor: colors.dangerBg,
      borderColor: colors.dangerBorder,
    },
    statusText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.text,
    },
    statusSuccessText: {
      color: colors.accent,
    },
    statusInfoText: {
      color: colors.infoText,
    },
    statusErrorText: {
      color: colors.danger,
    },
    releaseNotes: {
      fontSize: 11,
      color: colors.muted,
      lineHeight: 15,
    },
    actionsRow: {
      flexDirection: "row",
      gap: 8,
    },
    flex1: {
      flex: 1,
    },
    primaryBtn: {
      minHeight: 40,
      paddingHorizontal: 12,
      borderRadius: RADII.md,
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
    },
    primaryPressed: {
      backgroundColor: colors.accentPressed,
    },
    primaryText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onAccent,
    },
    secondaryBtn: {
      minHeight: 40,
      paddingHorizontal: 12,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.accentBorder,
      backgroundColor: colors.accentSoft,
      justifyContent: "center",
      alignItems: "center",
    },
    secondaryPressed: {
      backgroundColor: colors.accentPressedBg,
    },
    secondaryText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.accent,
    },
    btnDisabled: {
      opacity: 0.6,
    },
    timestamp: {
      fontSize: 11,
      color: colors.muted,
    },
  });

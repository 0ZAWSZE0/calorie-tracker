import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { useAppUpdates } from "../context/UpdateContext";

export function MajorUpdateModal() {
  const { t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { majorPromptResult, openRelease, dismissMajorPrompt } = useAppUpdates();

  if (!majorPromptResult) {
    return null;
  }

  const handleUpdatePress = () => {
    const url = majorPromptResult.releaseUrl;
    dismissMajorPrompt();
    void openRelease(url);
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={dismissMajorPrompt}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={dismissMajorPrompt}
          accessible={false}
        />
        <View style={styles.dialog}>
          <View style={styles.iconCircle}>
            <Ionicons name="arrow-up-circle" size={32} color={colors.accent} />
          </View>

          <Text style={styles.title}>{t("updatesMajorModalTitle")}</Text>

          <View style={styles.versionPill}>
            <Text style={styles.versionPillText}>
              {t("updatesMajorVersionCompare", {
                current: majorPromptResult.currentVersion,
                latest: majorPromptResult.latestVersion,
              })}
            </Text>
          </View>

          <Text style={styles.body}>{t("updatesMajorModalBody")}</Text>

          {majorPromptResult.notes ? (
            <View style={styles.notesBox}>
              <Text style={styles.notesText} numberOfLines={5}>
                {majorPromptResult.notes}
              </Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={dismissMajorPrompt}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryPressed]}
            >
              <Text style={styles.secondaryText}>{t("updatesLaterButton")}</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={handleUpdatePress}
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryPressed]}
            >
              <Text style={styles.primaryText}>{t("updatesOpenReleaseButton")}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    dialog: {
      width: "100%",
      maxWidth: 380,
      backgroundColor: colors.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      alignItems: "center",
      gap: 10,
      shadowColor: colors.cardShadow,
      shadowOpacity: 0.14,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
    iconCircle: {
      width: 52,
      height: 52,
      borderRadius: RADII.pill,
      backgroundColor: colors.accentSoft,
      borderWidth: 1,
      borderColor: colors.accentBorder,
      justifyContent: "center",
      alignItems: "center",
    },
    title: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
      textAlign: "center",
    },
    versionPill: {
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      backgroundColor: colors.infoBg,
      borderWidth: 1,
      borderColor: colors.infoBorder,
    },
    versionPillText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.infoText,
    },
    body: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.muted,
      textAlign: "center",
    },
    notesBox: {
      width: "100%",
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    notesText: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.text,
    },
    actions: {
      width: "100%",
      flexDirection: "row",
      gap: 8,
      marginTop: 4,
    },
    secondaryBtn: {
      flex: 1,
      minHeight: 42,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    secondaryPressed: {
      backgroundColor: colors.pressedBg,
    },
    secondaryText: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
    },
    primaryBtn: {
      flex: 1,
      minHeight: 42,
      borderRadius: RADII.md,
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
    },
    primaryPressed: {
      backgroundColor: colors.accentPressed,
    },
    primaryText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onAccent,
    },
  });

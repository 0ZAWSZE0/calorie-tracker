import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import { useAppUpdates } from "../context/UpdateContext";

export function MajorUpdateModal() {
  const { t } = useTracker();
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
        <View style={styles.dialog}>
          <View style={styles.iconCircle}>
            <Ionicons name="arrow-up-circle" size={32} color={COLORS.accent} />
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

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(27, 36, 32, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  dialog: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    alignItems: "center",
    gap: 10,
    shadowColor: "#1B2420",
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accentSoft,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.text,
    textAlign: "center",
  },
  versionPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.infoBg,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
  },
  versionPillText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.infoText,
  },
  body: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.muted,
    textAlign: "center",
  },
  notesBox: {
    width: "100%",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  notesText: {
    fontSize: 12,
    lineHeight: 17,
    color: COLORS.text,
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
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryPressed: {
    backgroundColor: "#E5ECE8",
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});

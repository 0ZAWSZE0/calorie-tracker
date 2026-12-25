import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import {
  parseBackupJson,
  serializeBackupJson,
  serializeMealsCsv,
  serializeWeightsCsv,
  summarizeTrackerState,
  type BackupSummary,
} from "../lib/backup";
import { confirmAction } from "../lib/confirm";
import type { TranslationKey } from "../lib/i18n";
import type { TrackerState } from "../types/tracker";

export type BackupModalMode = "export-json" | "export-csv" | "import-json" | null;

interface BackupModalProps {
  mode: BackupModalMode;
  state: TrackerState;
  onClose: () => void;
  onImportSuccess: (nextState: TrackerState, summary: BackupSummary) => void;
}

function triggerWebDownload(content: string, filename: string, mimeType: string): boolean {
  if (Platform.OS !== "web" || typeof document === "undefined" || typeof URL === "undefined") {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return true;
}

export function BackupModal({
  mode,
  state,
  onClose,
  onImportSuccess,
}: BackupModalProps) {
  const { t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [csvTarget, setCsvTarget] = useState<"meals" | "weights">("meals");
  const [importText, setImportText] = useState("");
  const [errorKey, setErrorKey] = useState<TranslationKey | "">("");
  const [feedbackKey, setFeedbackKey] = useState<TranslationKey | "">("");

  useEffect(() => {
    if (!mode) return;
    setCsvTarget("meals");
    setImportText("");
    setErrorKey("");
    setFeedbackKey("");
  }, [mode]);

  const summary = useMemo(() => summarizeTrackerState(state), [state]);

  const exportPayload = useMemo(() => {
    if (mode === "export-json") {
      return {
        text: serializeBackupJson(state),
        filename: "calorie-tracker-backup.json",
        mimeType: "application/json;charset=utf-8",
      };
    }
    if (mode === "export-csv") {
      if (csvTarget === "weights") {
        return {
          text: serializeWeightsCsv(state.weightsByDate),
          filename: "calorie-tracker-weights.csv",
          mimeType: "text/csv;charset=utf-8",
        };
      }
      return {
        text: serializeMealsCsv(state.entriesByDate, state.goalByDate, state.goal),
        filename: "calorie-tracker-meals.csv",
        mimeType: "text/csv;charset=utf-8",
      };
    }
    return { text: "", filename: "", mimeType: "text/plain" };
  }, [mode, csvTarget, state]);

  if (!mode) {
    return null;
  }

  const titleKey: TranslationKey =
    mode === "export-json"
      ? "backupModalExportJsonTitle"
      : mode === "export-csv"
        ? "backupModalExportCsvTitle"
        : "backupModalImportJsonTitle";

  const handleShare = async () => {
    try {
      await Share.share({
        title: exportPayload.filename,
        message: exportPayload.text,
      });
    } catch {
      // User dismissed share sheet or platform unavailable; selectable text remains usable.
    }
  };

  const handleDownload = () => {
    const started = triggerWebDownload(
      exportPayload.text,
      exportPayload.filename,
      exportPayload.mimeType
    );
    if (started) {
      setFeedbackKey("backupDownloadedStatus");
    }
  };

  const handleImport = async () => {
    const parsed = parseBackupJson(importText);
    if (parsed.errorKey || !parsed.state || !parsed.summary) {
      setErrorKey(parsed.errorKey || "errorBackupInvalidFormat");
      return;
    }

    setErrorKey("");
    const confirmed = await confirmAction(
      t("confirmImportBackupTitle"),
      t("confirmImportBackupBody", {
        meals: parsed.summary.mealCount,
        weights: parsed.summary.weightCount,
        favorites: parsed.summary.favoriteCount,
      }),
      t("restoreBackupButton"),
      t("cancelButton")
    );
    if (!confirmed) return;

    onImportSuccess(parsed.state, parsed.summary);
    onClose();
  };

  const bottomPad = Math.max(insets.bottom, 20) + 8;

  return (
    <Modal visible={Boolean(mode)} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.backdrop}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessible={false}
        />
        <View style={[styles.sheet, { paddingBottom: bottomPad }]}>
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <Text style={styles.title}>{t(titleKey)}</Text>
              <Text style={styles.subtitle}>
                {mode === "import-json"
                  ? t("backupModalImportHint")
                  : t("backupModalStats", {
                      days: summary.dayCount,
                      meals: summary.mealCount,
                      weights: summary.weightCount,
                      favorites: summary.favoriteCount,
                    })}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t("cancelButton")}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
            >
              <Ionicons name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          {mode === "export-csv" ? (
            <View style={styles.segmentRow}>
              {(["meals", "weights"] as const).map((target) => {
                const active = csvTarget === target;
                return (
                  <Pressable
                    key={target}
                    onPress={() => {
                      setCsvTarget(target);
                      setFeedbackKey("");
                    }}
                    accessibilityRole="button"
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {t(target === "meals" ? "backupModalCsvMeals" : "backupModalCsvWeights")}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {mode === "import-json" ? (
            <TextInput
              value={importText}
              onChangeText={(val) => {
                setImportText(val);
                if (errorKey) setErrorKey("");
              }}
              placeholder={t("backupModalImportPlaceholder")}
              placeholderTextColor={colors.muted}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              textAlignVertical="top"
              style={styles.textArea}
            />
          ) : (
            <>
              <Text style={styles.copyHint}>{t("backupModalCopyHint")}</Text>
              <ScrollView style={[styles.textArea, styles.textAreaReadOnly]}>
                <Text selectable style={styles.codeText}>
                  {exportPayload.text}
                </Text>
              </ScrollView>
            </>
          )}

          {errorKey ? <Text style={styles.errorText}>{t(errorKey)}</Text> : null}
          {feedbackKey ? <Text style={styles.feedbackText}>{t(feedbackKey)}</Text> : null}

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={({ pressed }) => [styles.btn, styles.cancelBtn, pressed && styles.cancelPressed]}
            >
              <Text style={styles.cancelText}>{t("cancelButton")}</Text>
            </Pressable>

            {mode === "import-json" ? (
              <Pressable
                onPress={() => void handleImport()}
                accessibilityRole="button"
                style={({ pressed }) => [styles.btn, styles.primaryBtn, pressed && styles.primaryPressed]}
              >
                <Text style={styles.primaryText}>{t("restoreBackupButton")}</Text>
              </Pressable>
            ) : (
              <View style={styles.exportActions}>
                {Platform.OS === "web" ? (
                  <Pressable
                    onPress={handleDownload}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.btn,
                      styles.secondaryBtn,
                      pressed && styles.secondaryPressed,
                    ]}
                  >
                    <Text style={styles.secondaryText}>{t("downloadButton")}</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => void handleShare()}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.btn,
                    styles.primaryBtn,
                    pressed && styles.primaryPressed,
                  ]}
                >
                  <Text style={styles.primaryText}>{t("shareButton")}</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = ({ colors }: AppTheme) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "86%",
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    gap: 10,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  subtitle: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: "500",
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  closeBtnPressed: {
    backgroundColor: colors.pressedBg,
  },
  segmentRow: {
    flexDirection: "row",
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  segmentBtnActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
  },
  segmentTextActive: {
    color: colors.accent,
  },
  copyHint: {
    fontSize: 12,
    color: colors.muted,
  },
  textArea: {
    minHeight: 210,
    maxHeight: 320,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 12,
    fontSize: 12,
    color: colors.text,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  textAreaReadOnly: {
    backgroundColor: colors.surfaceMuted,
  },
  codeText: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.text,
    fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
  },
  feedbackText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.accent,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  exportActions: {
    flexDirection: "row",
    gap: 8,
  },
  btn: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelBtn: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  cancelPressed: {
    backgroundColor: colors.pressedBg,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
  },
  secondaryPressed: {
    backgroundColor: colors.accentPressedBg,
  },
  secondaryText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.accent,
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
});

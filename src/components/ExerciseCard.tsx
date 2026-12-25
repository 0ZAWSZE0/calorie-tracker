import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { confirmAction } from "../lib/confirm";
import {
  EXERCISE_PRESETS,
  estimateExerciseCalories,
  sumDayExerciseCalories,
  validateExerciseInput,
} from "../lib/exercise";
import type { TranslationKey } from "../lib/i18n";
import { getLatestWeightKg } from "../lib/weight";
import { AppCard } from "./AppCard";

const DURATION_OVERRIDES: ReadonlyArray<number | null> = [null, 15, 30, 45, 60];

interface ExerciseCardProps {
  date: string;
  bare?: boolean;
}

export function ExerciseCard({ date, bare = false }: ExerciseCardProps) {
  const {
    language,
    state,
    addExercise,
    deleteExercise,
    setEatBackExerciseCalories,
    t,
  } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [showCustom, setShowCustom] = useState(false);
  const [durationOverride, setDurationOverride] = useState<number | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [minutesInput, setMinutesInput] = useState("30");
  const [kcalInput, setKcalInput] = useState("");
  const [errorKey, setErrorKey] = useState<TranslationKey | "">("");
  const [statusText, setStatusText] = useState("");

  const entries = useMemo(
    () => state.exerciseByDate[date] ?? [],
    [state.exerciseByDate, date]
  );
  const totalBurned = useMemo(() => sumDayExerciseCalories(entries), [entries]);
  const weightKg = useMemo(
    () => getLatestWeightKg(state.weightsByDate, date)?.weight ?? state.profile?.weightKg ?? null,
    [state.weightsByDate, date, state.profile?.weightKg]
  );

  const handlePresetAdd = (presetId: string) => {
    const preset = EXERCISE_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    const label = preset.name[language];
    const mins = durationOverride ?? preset.minutes;
    const kcal = estimateExerciseCalories(preset.met, mins, weightKg);
    addExercise({ name: label, minutes: mins, caloriesBurned: kcal, date });
    setErrorKey("");
    setStatusText(
      t("exerciseAddedStatus", { name: label, minutes: mins, calories: kcal })
    );
  };

  const handleAddCustom = () => {
    const trimmedName = nameInput.trim();
    const parsedMinutes = Number.parseInt(minutesInput.trim(), 10);
    const parsedKcal = Number.parseInt(kcalInput.trim(), 10);
    const err = validateExerciseInput(trimmedName, parsedMinutes, parsedKcal);
    if (err) {
      setErrorKey(err);
      return;
    }
    addExercise({
      name: trimmedName,
      minutes: parsedMinutes,
      caloriesBurned: parsedKcal,
      date,
    });
    setErrorKey("");
    setNameInput("");
    setMinutesInput("30");
    setKcalInput("");
    setStatusText(
      t("exerciseAddedStatus", {
        name: trimmedName,
        minutes: parsedMinutes,
        calories: parsedKcal,
      })
    );
  };

  const Wrapper = bare ? View : AppCard;

  return (
    <Wrapper>
      {!bare || totalBurned > 0 ? (
        <View style={styles.headerRow}>
          {!bare ? (
            <View style={styles.titleRow}>
              <Ionicons name="flame-outline" size={18} color={colors.warning} />
              <Text style={styles.heading}>{t("exerciseHeading")}</Text>
            </View>
          ) : (
            <View />
          )}
          {totalBurned > 0 ? (
            <View style={styles.burnedBadge}>
              <Text style={styles.burnedText}>
                {t("exerciseTotalBurned", { calories: totalBurned })}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <Text style={styles.hint}>{t("exercisePresetHint")}</Text>
      <View style={styles.durationRow}>
        {DURATION_OVERRIDES.map((mins) => {
          const active = durationOverride === mins;
          return (
            <Pressable
              key={mins === null ? "auto" : String(mins)}
              accessibilityRole="button"
              onPress={() => setDurationOverride(mins)}
              style={[styles.durationChip, active && styles.durationChipActive]}
            >
              <Text style={[styles.durationText, active && styles.durationTextActive]}>
                {mins === null ? t("exerciseDurationAuto") : `${mins}m`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.presetRow}
      >
        {EXERCISE_PRESETS.map((preset) => {
          const mins = durationOverride ?? preset.minutes;
          const kcal = estimateExerciseCalories(preset.met, mins, weightKg);
          const label = preset.name[language];
          return (
            <Pressable
              key={preset.id}
              accessibilityRole="button"
              onPress={() => handlePresetAdd(preset.id)}
              style={({ pressed }) => [styles.presetChip, pressed && styles.presetPressed]}
            >
              <Text style={styles.presetName}>{label}</Text>
              <Text style={styles.presetMeta}>
                {mins}m · -{kcal}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.eatBackRow}>
        <View style={styles.eatBackTextCol}>
          <Text style={styles.eatBackLabel}>{t("exerciseEatBackToggleLabel")}</Text>
          <Text style={styles.eatBackHint}>{t("exerciseEatBackToggleHint")}</Text>
        </View>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: state.eatBackExerciseCalories }}
          accessibilityLabel={t("exerciseEatBackToggleLabel")}
          onPress={() => setEatBackExerciseCalories(!state.eatBackExerciseCalories)}
          style={[
            styles.toggleTrack,
            state.eatBackExerciseCalories && styles.toggleTrackActive,
          ]}
        >
          <View
            style={[
              styles.toggleThumb,
              state.eatBackExerciseCalories && styles.toggleThumbActive,
            ]}
          />
        </Pressable>
      </View>

      <View style={styles.toggleRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setShowCustom((prev) => !prev);
            setErrorKey("");
          }}
          style={({ pressed }) => [styles.toggleBtn, pressed && styles.togglePressed]}
        >
          <Text style={styles.toggleText}>
            {t(showCustom ? "exerciseCustomToggleHide" : "exerciseCustomToggleShow")}
          </Text>
        </Pressable>
      </View>

      {showCustom ? (
        <View style={styles.customForm}>
          <View style={styles.field}>
            <Text style={styles.label}>{t("exerciseNameLabel")}</Text>
            <TextInput
              value={nameInput}
              onChangeText={(val) => {
                setNameInput(val);
                if (errorKey) setErrorKey("");
              }}
              placeholder={t("exerciseNamePlaceholder")}
              placeholderTextColor={colors.muted}
              style={styles.input}
            />
          </View>
          <View style={styles.twoCol}>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.label}>{t("exerciseMinutesLabel")}</Text>
              <TextInput
                value={minutesInput}
                onChangeText={(val) => {
                  setMinutesInput(val);
                  if (errorKey) setErrorKey("");
                }}
                keyboardType="number-pad"
                style={styles.input}
              />
            </View>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.label}>{t("exerciseCaloriesLabel")}</Text>
              <TextInput
                value={kcalInput}
                onChangeText={(val) => {
                  setKcalInput(val);
                  if (errorKey) setErrorKey("");
                }}
                keyboardType="number-pad"
                placeholder="e.g., 220"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={handleAddCustom}
            style={({ pressed }) => [styles.addBtn, pressed && styles.addBtnPressed]}
          >
            <Text style={styles.addBtnText}>{t("exerciseAddButton")}</Text>
          </Pressable>
          {errorKey ? <Text style={styles.errorText}>{t(errorKey)}</Text> : null}
        </View>
      ) : null}

      {statusText ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{statusText}</Text>
        </View>
      ) : null}

      {entries.length === 0 ? (
        <Text style={styles.emptyText}>{t("exerciseEmptyState")}</Text>
      ) : (
        <View style={styles.list}>
          {entries.map((entry) => (
            <View key={entry.id} style={styles.entryRow}>
              <View style={styles.entryInfo}>
                <Text style={styles.entryName}>{entry.name}</Text>
                <Text style={styles.entryMeta}>
                  {entry.minutes} min · -{entry.caloriesBurned} {t("unitKcal")}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("exerciseDeleteAria", { name: entry.name })}
                onPress={() => {
                  void (async () => {
                    const ok = await confirmAction(
                      t("confirmDeleteTitle"),
                      t("confirmDeleteItemBody", { name: entry.name }),
                      t("deleteEntryButton"),
                      t("cancelButton")
                    );
                    if (ok) deleteExercise(date, entry.id);
                  })();
                }}
                style={styles.deleteBtn}
              >
                <Ionicons name="trash-outline" size={17} color={colors.danger} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </Wrapper>
  );
}

const createStyles = ({ colors, macroColors, waterColors }: AppTheme) => StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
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
    color: colors.text,
  },
  burnedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: colors.warningBg,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  burnedText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.warning,
  },
  hint: {
    fontSize: 12,
    color: colors.muted,
    marginBottom: 6,
  },
  durationRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 8,
  },
  durationChip: {
    minHeight: 28,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  durationChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentBorder,
  },
  durationText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.muted,
  },
  durationTextActive: {
    color: colors.accent,
    fontWeight: "700",
  },
  eatBackRow: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  eatBackTextCol: {
    flex: 1,
    gap: 2,
  },
  eatBackLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
  },
  eatBackHint: {
    fontSize: 11,
    color: colors.muted,
  },
  toggleTrack: {
    width: 44,
    height: 26,
    borderRadius: RADII.pill,
    backgroundColor: colors.trackBg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 2,
    justifyContent: "center",
  },
  toggleTrackActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: RADII.pill,
    backgroundColor: colors.onAccent,
  },
  toggleThumbActive: {
    alignSelf: "flex-end",
  },
  presetRow: {
    gap: 8,
    paddingRight: 4,
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.warningBg,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  presetPressed: {
    backgroundColor: colors.warningPressedBg,
  },
  presetName: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.warningStrongText,
  },
  presetMeta: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.warning,
  },
  toggleRow: {
    marginTop: 8,
    alignItems: "flex-start",
  },
  toggleBtn: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: RADII.sm,
  },
  togglePressed: {
    backgroundColor: colors.accentSoft,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.accent,
  },
  customForm: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 8,
  },
  field: {
    gap: 4,
  },
  twoCol: {
    flexDirection: "row",
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
  },
  input: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    fontSize: 14,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  addBtn: {
    minHeight: 40,
    borderRadius: RADII.md,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  addBtnPressed: {
    backgroundColor: colors.accentPressed,
  },
  addBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.onAccent,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
  },
  toast: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: colors.accentSoft,
  },
  toastText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
  },
  emptyText: {
    marginTop: 8,
    fontSize: 12,
    color: colors.muted,
  },
  list: {
    marginTop: 10,
    gap: 6,
  },
  entryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  entryInfo: {
    flex: 1,
    gap: 2,
  },
  entryName: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  entryMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.warning,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
});

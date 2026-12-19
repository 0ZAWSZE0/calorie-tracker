import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import {
  EXERCISE_PRESETS,
  estimateExerciseCalories,
  sumDayExerciseCalories,
  validateExerciseInput,
} from "../lib/exercise";
import type { TranslationKey } from "../lib/i18n";
import { AppCard } from "./AppCard";

interface ExerciseCardProps {
  date: string;
  bare?: boolean;
}

export function ExerciseCard({ date, bare = false }: ExerciseCardProps) {
  const { language, state, addExercise, deleteExercise, t } = useTracker();
  const [showCustom, setShowCustom] = useState(false);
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
  const weightKg = state.weightsByDate[date] ?? state.profile?.weightKg ?? null;

  const handlePresetAdd = (presetId: string) => {
    const preset = EXERCISE_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    const label = preset.name[language];
    const kcal = estimateExerciseCalories(preset.met, preset.minutes, weightKg);
    addExercise({ name: label, minutes: preset.minutes, caloriesBurned: kcal, date });
    setErrorKey("");
    setStatusText(
      t("exerciseAddedStatus", { name: label, minutes: preset.minutes, calories: kcal })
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
              <Ionicons name="flame-outline" size={18} color={COLORS.warning} />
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.presetRow}
      >
        {EXERCISE_PRESETS.map((preset) => {
          const kcal = estimateExerciseCalories(preset.met, preset.minutes, weightKg);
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
                {preset.minutes}m · -{kcal}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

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
              placeholderTextColor={COLORS.muted}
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
                placeholderTextColor={COLORS.muted}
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
                onPress={() => deleteExercise(date, entry.id)}
                style={styles.deleteBtn}
              >
                <Ionicons name="trash-outline" size={17} color={COLORS.danger} />
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </Wrapper>
  );
}

const styles = StyleSheet.create({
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
    color: COLORS.text,
  },
  burnedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  burnedText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.warning,
  },
  hint: {
    fontSize: 12,
    color: COLORS.muted,
    marginBottom: 8,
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
    borderColor: "#FDE68A",
    backgroundColor: "#FFFBEB",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  presetPressed: {
    backgroundColor: "#FEF3C7",
  },
  presetName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#92400E",
  },
  presetMeta: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.warning,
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
    backgroundColor: COLORS.accentSoft,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.accent,
  },
  customForm: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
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
    color: COLORS.muted,
  },
  input: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  addBtn: {
    minHeight: 40,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  addBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  addBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  errorText: {
    fontSize: 12,
    color: COLORS.danger,
  },
  toast: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.accentSoft,
  },
  toastText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.accent,
  },
  emptyText: {
    marginTop: 8,
    fontSize: 12,
    color: COLORS.muted,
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
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  entryInfo: {
    flex: 1,
    gap: 2,
  },
  entryName: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  entryMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.warning,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
});

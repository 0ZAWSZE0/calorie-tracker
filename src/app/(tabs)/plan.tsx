import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AppCard } from "../../components/AppCard";
import { BackupModal, type BackupModalMode } from "../../components/BackupModal";
import { COLORS, MACRO_COLORS, RADII } from "../../constants/theme";
import { GOAL_NAME_KEY_MAP, useTracker } from "../../context/TrackerContext";
import type { BackupSummary } from "../../lib/backup";
import { confirmAction } from "../../lib/confirm";
import type { TranslationKey } from "../../lib/i18n";
import { calculateCaloriePlan, validateProfile } from "../../lib/planner";
import { MAX_WATER_GOAL_ML, MIN_WATER_GOAL_ML } from "../../lib/water";
import type { ActivityLevel, FitnessGoal, Sex, UserProfile } from "../../types/tracker";

const ACTIVITY_OPTIONS: ReadonlyArray<{ key: ActivityLevel; labelKey: TranslationKey }> = [
  { key: "sedentary", labelKey: "activitySedentary" },
  { key: "light", labelKey: "activityLight" },
  { key: "moderate", labelKey: "activityModerate" },
  { key: "active", labelKey: "activityActive" },
  { key: "extra", labelKey: "activityExtra" },
];

const GOAL_OPTIONS: ReadonlyArray<{ key: FitnessGoal; labelKey: TranslationKey }> = [
  { key: "loseFast", labelKey: "planGoalLoseFast" },
  { key: "loseMild", labelKey: "planGoalLoseMild" },
  { key: "maintain", labelKey: "planGoalMaintain" },
  { key: "gainMild", labelKey: "planGoalGainMild" },
  { key: "gainFast", labelKey: "planGoalGainFast" },
];

export default function PlanScreen() {
  const {
    state,
    applyCaloriePlan,
    setCustomGoal,
    setWaterGoal,
    loadSampleData,
    importBackupState,
    clearAllData,
    t,
  } = useTracker();

  const [sex, setSex] = useState<Sex>(state.profile?.sex ?? "male");
  const [age, setAge] = useState(state.profile ? String(state.profile.age) : "");
  const [heightCm, setHeightCm] = useState(
    state.profile ? String(state.profile.heightCm) : ""
  );
  const [weightKg, setWeightKg] = useState(
    state.profile ? String(state.profile.weightKg) : ""
  );
  const [activity, setActivity] = useState<ActivityLevel>(
    state.profile?.activity ?? "moderate"
  );
  const [goal, setGoal] = useState<FitnessGoal>(state.profile?.goal ?? "maintain");
  const [plannerErrorKey, setPlannerErrorKey] = useState<TranslationKey | "">("");
  const [appliedCalories, setAppliedCalories] = useState<number | null>(null);

  const [customGoalInput, setCustomGoalInput] = useState(String(state.goal));
  const [goalErrorKey, setGoalErrorKey] = useState<TranslationKey | "">("");
  const [waterGoalInput, setWaterGoalInput] = useState(String(state.waterGoalMl));
  const [waterGoalErrorKey, setWaterGoalErrorKey] = useState<TranslationKey | "">("");
  const [waterGoalStatusText, setWaterGoalStatusText] = useState("");
  const [backupMode, setBackupMode] = useState<BackupModalMode>(null);
  const [backupStatusText, setBackupStatusText] = useState("");

  useEffect(() => {
    if (state.profile) {
      setSex(state.profile.sex);
      setAge(String(state.profile.age));
      setHeightCm(String(state.profile.heightCm));
      setWeightKg(String(state.profile.weightKg));
      setActivity(state.profile.activity);
      setGoal(state.profile.goal);
    } else {
      setSex("male");
      setAge("");
      setHeightCm("");
      setWeightKg("");
      setActivity("moderate");
      setGoal("maintain");
    }
    setCustomGoalInput(String(state.goal));
    setWaterGoalInput(String(state.waterGoalMl));
  }, [state.profile, state.goal, state.waterGoalMl]);

  const buildCandidateProfile = (
    overrides?: Partial<UserProfile>
  ): UserProfile => ({
    sex: overrides?.sex ?? sex,
    age: age.trim() === "" ? Number.NaN : Number(age.trim()),
    heightCm: heightCm.trim() === "" ? Number.NaN : Number(heightCm.trim()),
    weightKg: weightKg.trim() === "" ? Number.NaN : Number(weightKg.trim()),
    activity: overrides?.activity ?? activity,
    goal: overrides?.goal ?? goal,
  });

  const handleApplyPlan = () => {
    const candidate = buildCandidateProfile();
    const result = applyCaloriePlan(candidate);
    if (result.errorKey) {
      setPlannerErrorKey(result.errorKey);
      setAppliedCalories(null);
      return;
    }
    setPlannerErrorKey("");
    setGoalErrorKey("");
    setAppliedCalories(result.targetCalories ?? null);
  };

  const handleQuickOptionChange = (overrides: Partial<UserProfile>) => {
    if (overrides.sex) setSex(overrides.sex);
    if (overrides.activity) setActivity(overrides.activity);
    if (overrides.goal) setGoal(overrides.goal);

    const candidate = buildCandidateProfile(overrides);
    if (validateProfile(candidate) === "") {
      const result = applyCaloriePlan(candidate);
      if (!result.errorKey) {
        setPlannerErrorKey("");
        setGoalErrorKey("");
        setAppliedCalories(result.targetCalories ?? null);
      }
    }
  };

  const activePlanResult = useMemo(() => {
    if (!state.profile) return null;
    const plan = calculateCaloriePlan(state.profile);
    return plan.errorKey ? null : plan;
  }, [state.profile]);

  const handleSaveCustomGoal = () => {
    const parsed = Number.parseInt(customGoalInput.trim(), 10);
    if (!Number.isInteger(parsed) || parsed < 200 || parsed > 10000) {
      setGoalErrorKey("errorGoalRange");
      return;
    }
    setGoalErrorKey("");
    setAppliedCalories(null);
    setCustomGoal(parsed);
  };

  const handleSaveWaterGoal = () => {
    const parsed = Number.parseInt(waterGoalInput.trim(), 10);
    if (
      !Number.isInteger(parsed) ||
      parsed < MIN_WATER_GOAL_ML ||
      parsed > MAX_WATER_GOAL_ML
    ) {
      setWaterGoalErrorKey("errorWaterGoalRange");
      setWaterGoalStatusText("");
      return;
    }
    setWaterGoalErrorKey("");
    setWaterGoal(parsed);
    setWaterGoalStatusText(t("waterGoalUpdatedStatus", { goal: parsed }));
  };

  const handleLoadSample = async () => {
    const hasData =
      Object.keys(state.entriesByDate).length > 0 ||
      Object.keys(state.weightsByDate).length > 0 ||
      Boolean(state.profile);

    if (hasData) {
      const ok = await confirmAction(
        t("loadSampleButton"),
        t("confirmLoadSampleData"),
        t("loadSampleButton"),
        t("cancelButton")
      );
      if (!ok) return;
    }
    setAppliedCalories(null);
    setPlannerErrorKey("");
    setGoalErrorKey("");
    loadSampleData();
  };

  const handleClearAll = async () => {
    const ok = await confirmAction(
      t("clearAllDataButton"),
      t("confirmClearAllData"),
      t("clearAllDataButton"),
      t("cancelButton")
    );
    if (!ok) return;
    setAppliedCalories(null);
    setPlannerErrorKey("");
    setGoalErrorKey("");
    setBackupStatusText("");
    clearAllData();
  };

  const handleImportSuccess = (nextState: typeof state, summary: BackupSummary) => {
    setAppliedCalories(null);
    setPlannerErrorKey("");
    setGoalErrorKey("");
    importBackupState(nextState);
    setBackupStatusText(
      t("backupImportedStatus", {
        meals: summary.mealCount,
        weights: summary.weightCount,
      })
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        <AppCard>
          <Text style={styles.heading}>{t("plannerHeading")}</Text>
          <Text style={styles.intro}>{t("plannerDescription")}</Text>

          <View style={styles.twoColRow}>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.label}>{t("sexLabel")}</Text>
              <View style={styles.segmentedRow}>
                {(["male", "female"] as const).map((option) => (
                  <Pressable
                    key={option}
                    onPress={() => handleQuickOptionChange({ sex: option })}
                    style={[styles.segBtn, sex === option && styles.segBtnActive]}
                  >
                    <Text style={[styles.segText, sex === option && styles.segTextActive]}>
                      {t(option === "male" ? "sexMale" : "sexFemale")}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.label}>{t("ageLabel")}</Text>
              <TextInput
                value={age}
                onChangeText={(val) => {
                  setAge(val);
                  if (plannerErrorKey) setPlannerErrorKey("");
                }}
                keyboardType="number-pad"
                placeholder={t("agePlaceholder")}
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.twoColRow}>
            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.label}>{t("heightLabel")}</Text>
              <TextInput
                value={heightCm}
                onChangeText={(val) => {
                  setHeightCm(val);
                  if (plannerErrorKey) setPlannerErrorKey("");
                }}
                keyboardType="decimal-pad"
                placeholder={t("heightPlaceholder")}
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>

            <View style={[styles.field, styles.flex1]}>
              <Text style={styles.label}>{t("weightLabel")}</Text>
              <TextInput
                value={weightKg}
                onChangeText={(val) => {
                  setWeightKg(val);
                  if (plannerErrorKey) setPlannerErrorKey("");
                }}
                keyboardType="decimal-pad"
                placeholder={t("weightPlaceholder")}
                placeholderTextColor={COLORS.muted}
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t("activityLabel")}</Text>
            <View style={styles.optionStack}>
              {ACTIVITY_OPTIONS.map((opt) => {
                const active = activity === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleQuickOptionChange({ activity: opt.key })}
                    style={[styles.choiceRow, active && styles.choiceRowActive]}
                  >
                    <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                      {t(opt.labelKey)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t("planGoalLabel")}</Text>
            <View style={styles.optionStack}>
              {GOAL_OPTIONS.map((opt) => {
                const active = goal === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => handleQuickOptionChange({ goal: opt.key })}
                    style={[styles.choiceRow, active && styles.choiceRowActive]}
                  >
                    <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                      {t(opt.labelKey)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <Pressable
            onPress={handleApplyPlan}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
          >
            <Text style={styles.primaryBtnText}>{t("calculatePlanButton")}</Text>
          </Pressable>

          {plannerErrorKey ? <Text style={styles.errorText}>{t(plannerErrorKey)}</Text> : null}

          {appliedCalories !== null ? (
            <View style={styles.statusBanner}>
              <Text style={styles.statusBannerText}>
                {t("planAppliedStatus", { calories: appliedCalories })}
              </Text>
            </View>
          ) : null}

          {activePlanResult && activePlanResult.goal ? (
            <View style={styles.resultBox}>
              <View style={styles.metricsRow}>
                <View style={styles.metricTile}>
                  <Text style={styles.metricLabel}>{t("planBmrLabel")}</Text>
                  <Text style={styles.metricValue}>
                    {activePlanResult.bmr} {t("unitKcal")}
                  </Text>
                </View>
                <View style={styles.metricTile}>
                  <Text style={styles.metricLabel}>{t("planTdeeLabel")}</Text>
                  <Text style={styles.metricValue}>
                    {activePlanResult.tdee} {t("unitKcal")}
                  </Text>
                </View>
                <View style={[styles.metricTile, styles.metricTileHighlight]}>
                  <Text style={styles.metricLabel}>{t("planTargetLabel")}</Text>
                  <Text style={[styles.metricValue, styles.metricHighlightText]}>
                    {activePlanResult.targetCalories} {t("unitKcal")}
                  </Text>
                </View>
              </View>

              <Text style={styles.deltaNote}>
                {(() => {
                  const goalName = t(GOAL_NAME_KEY_MAP[activePlanResult.goal]);
                  const offset = activePlanResult.actualOffset ?? 0;
                  if (offset < 0) {
                    return t("planDeltaDeficit", {
                      goal: goalName,
                      offset: Math.abs(offset),
                    });
                  }
                  if (offset > 0) {
                    return t("planDeltaSurplus", { goal: goalName, offset });
                  }
                  return t("planDeltaMaintain", { goal: goalName });
                })()}
              </Text>

              {activePlanResult.safetyFloorApplied && activePlanResult.safetyFloor ? (
                <Text style={styles.safetyNote}>
                  {t("planSafetyNote", { floor: activePlanResult.safetyFloor })}
                </Text>
              ) : null}

              {activePlanResult.macroTargets ? (
                <View style={styles.macroTargetsWrap}>
                  <Text style={styles.macroTargetsHeading}>{t("macroDailyTargetsHeading")}</Text>
                  <View style={styles.metricsRow}>
                    <View
                      style={[
                        styles.macroTile,
                        { backgroundColor: MACRO_COLORS.protein.bg },
                      ]}
                    >
                      <Text
                        style={[styles.macroTileLabel, { color: MACRO_COLORS.protein.text }]}
                      >
                        {t("macroProteinShort")}
                      </Text>
                      <Text
                        style={[styles.macroTileValue, { color: MACRO_COLORS.protein.text }]}
                      >
                        {activePlanResult.macroTargets.proteinG} g
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.macroTile,
                        { backgroundColor: MACRO_COLORS.carbs.bg },
                      ]}
                    >
                      <Text style={[styles.macroTileLabel, { color: MACRO_COLORS.carbs.text }]}>
                        {t("macroCarbsShort")}
                      </Text>
                      <Text style={[styles.macroTileValue, { color: MACRO_COLORS.carbs.text }]}>
                        {activePlanResult.macroTargets.carbsG} g
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.macroTile,
                        { backgroundColor: MACRO_COLORS.fat.bg },
                      ]}
                    >
                      <Text style={[styles.macroTileLabel, { color: MACRO_COLORS.fat.text }]}>
                        {t("macroFatShort")}
                      </Text>
                      <Text style={[styles.macroTileValue, { color: MACRO_COLORS.fat.text }]}>
                        {activePlanResult.macroTargets.fatG} g
                      </Text>
                    </View>
                  </View>
                </View>
              ) : null}

              <Text style={styles.disclaimer}>{t("planFormulaDisclaimer")}</Text>
            </View>
          ) : null}
        </AppCard>

        <AppCard>
          <Text style={styles.heading}>{t("goalOverrideHeading")}</Text>
          <Text style={styles.label}>{t("goalInputLabel")}</Text>
          <View style={styles.goalRow}>
            <TextInput
              value={customGoalInput}
              onChangeText={(val) => {
                setCustomGoalInput(val);
                if (goalErrorKey) setGoalErrorKey("");
              }}
              keyboardType="number-pad"
              style={[styles.input, styles.flex1]}
            />
            <Pressable
              onPress={handleSaveCustomGoal}
              style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryPressed]}
            >
              <Text style={styles.secondaryText}>{t("updateGoalButton")}</Text>
            </Pressable>
          </View>
          {goalErrorKey ? <Text style={styles.errorText}>{t(goalErrorKey)}</Text> : null}

          <View style={styles.waterGoalWrap}>
            <Text style={styles.label}>{t("waterGoalLabel")}</Text>
            <View style={styles.goalRow}>
              <TextInput
                value={waterGoalInput}
                onChangeText={(val) => {
                  setWaterGoalInput(val);
                  if (waterGoalErrorKey) setWaterGoalErrorKey("");
                  if (waterGoalStatusText) setWaterGoalStatusText("");
                }}
                keyboardType="number-pad"
                style={[styles.input, styles.flex1]}
              />
              <Pressable
                accessibilityRole="button"
                onPress={handleSaveWaterGoal}
                style={({ pressed }) => [styles.secondaryBtn, pressed && styles.secondaryPressed]}
              >
                <Text style={styles.secondaryText}>{t("updateGoalButton")}</Text>
              </Pressable>
            </View>
            {waterGoalErrorKey ? (
              <Text style={styles.errorText}>{t(waterGoalErrorKey)}</Text>
            ) : null}
            {waterGoalStatusText ? (
              <View style={styles.statusBanner}>
                <Text style={styles.statusBannerText}>{waterGoalStatusText}</Text>
              </View>
            ) : null}
          </View>
        </AppCard>

        <AppCard>
          <Text style={styles.heading}>{t("backupHeading")}</Text>
          <Text style={styles.intro}>{t("backupDescription")}</Text>
          <View style={styles.backupRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setBackupStatusText("");
                setBackupMode("export-json");
              }}
              style={({ pressed }) => [
                styles.secondaryBtn,
                styles.flex1,
                pressed && styles.secondaryPressed,
              ]}
            >
              <Text style={styles.secondaryText}>{t("exportJsonButton")}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setBackupStatusText("");
                setBackupMode("export-csv");
              }}
              style={({ pressed }) => [
                styles.secondaryBtn,
                styles.flex1,
                pressed && styles.secondaryPressed,
              ]}
            >
              <Text style={styles.secondaryText}>{t("exportCsvButton")}</Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setBackupStatusText("");
              setBackupMode("import-json");
            }}
            style={({ pressed }) => [
              styles.importBtn,
              pressed && styles.importBtnPressed,
            ]}
          >
            <Text style={styles.importBtnText}>{t("importJsonButton")}</Text>
          </Pressable>
          {backupStatusText ? (
            <View style={styles.statusBanner}>
              <Text style={styles.statusBannerText}>{backupStatusText}</Text>
            </View>
          ) : null}
        </AppCard>

        <AppCard>
          <Text style={styles.heading}>{t("demoDataHeading")}</Text>
          <Text style={styles.intro}>{t("demoDataDescription")}</Text>
          <View style={styles.demoRow}>
            <Pressable
              onPress={() => void handleLoadSample()}
              style={({ pressed }) => [
                styles.secondaryBtn,
                styles.flex1,
                pressed && styles.secondaryPressed,
              ]}
            >
              <Text style={styles.secondaryText}>{t("loadSampleButton")}</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleClearAll()}
              style={({ pressed }) => [
                styles.dangerBtn,
                styles.flex1,
                pressed && styles.dangerPressed,
              ]}
            >
              <Text style={styles.dangerText}>{t("clearAllDataButton")}</Text>
            </Pressable>
          </View>
        </AppCard>
      </View>

      <BackupModal
        mode={backupMode}
        state={state}
        onClose={() => setBackupMode(null)}
        onImportSuccess={handleImportSuccess}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 12,
    paddingBottom: 28,
  },
  inner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 12,
  },
  heading: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 8,
  },
  intro: {
    fontSize: 13,
    color: COLORS.muted,
    marginBottom: 12,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 10,
  },
  field: {
    gap: 5,
    marginBottom: 10,
  },
  flex1: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.muted,
    marginBottom: 4,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  segmentedRow: {
    flexDirection: "row",
    gap: 6,
  },
  segBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  segBtnActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  segText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  segTextActive: {
    color: COLORS.accent,
  },
  optionStack: {
    gap: 6,
  },
  choiceRow: {
    minHeight: 42,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
  },
  choiceRowActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  choiceText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  choiceTextActive: {
    color: COLORS.accent,
  },
  primaryBtn: {
    minHeight: 44,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: COLORS.danger,
  },
  statusBanner: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.accentSoft,
  },
  statusBannerText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.accent,
  },
  resultBox: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  metricsRow: {
    flexDirection: "row",
    gap: 8,
  },
  metricTile: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    padding: 9,
    gap: 3,
  },
  metricTileHighlight: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  metricLabel: {
    fontSize: 11,
    color: COLORS.muted,
    fontWeight: "600",
  },
  metricValue: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  metricHighlightText: {
    color: COLORS.accent,
  },
  deltaNote: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  safetyNote: {
    marginTop: 6,
    fontSize: 13,
    color: COLORS.warning,
  },
  macroTargetsWrap: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 8,
  },
  macroTargetsHeading: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.muted,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  macroTile: {
    flex: 1,
    borderRadius: RADII.md,
    padding: 9,
    gap: 2,
    alignItems: "center",
  },
  macroTileLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  macroTileValue: {
    fontSize: 14,
    fontWeight: "700",
  },
  disclaimer: {
    marginTop: 6,
    fontSize: 12,
    color: COLORS.muted,
  },
  goalRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  waterGoalWrap: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  secondaryBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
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
  demoRow: {
    flexDirection: "row",
    gap: 8,
  },
  backupRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  importBtn: {
    minHeight: 44,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  importBtnPressed: {
    backgroundColor: "#D5EDE0",
  },
  importBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.accent,
  },
  dangerBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    backgroundColor: "transparent",
    justifyContent: "center",
    alignItems: "center",
  },
  dangerPressed: {
    backgroundColor: COLORS.dangerBg,
  },
  dangerText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.danger,
  },
});

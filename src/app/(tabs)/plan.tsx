import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { AdaptiveTdeeCard } from "../../components/AdaptiveTdeeCard";
import { AppCard } from "../../components/AppCard";
import { BackupModal, type BackupModalMode } from "../../components/BackupModal";
import { CloudSyncCard } from "../../components/CloudSyncCard";
import { UpdateCheckCard } from "../../components/UpdateCheckCard";
import { COLORS, MACRO_COLORS, RADII } from "../../constants/theme";
import { GOAL_NAME_KEY_MAP, useTracker } from "../../context/TrackerContext";
import type { BackupSummary } from "../../lib/backup";
import { confirmAction } from "../../lib/confirm";
import type { TranslationKey } from "../../lib/i18n";
import { calculateCaloriePlan, validateProfile } from "../../lib/planner";
import { MAX_WATER_GOAL_ML, MIN_WATER_GOAL_ML } from "../../lib/water";
import { getLatestWeightKg, round1 } from "../../lib/weight";
import type { ActivityLevel, FitnessGoal, Sex, UserProfile } from "../../types/tracker";

type PlanSubTab = "goals" | "account" | "data";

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
    setEatBackExerciseCalories,
    loadSampleData,
    importBackupState,
    clearAllData,
    reopenOnboarding,
    t,
  } = useTracker();

  const [subTab, setSubTab] = useState<PlanSubTab>("goals");
  const [showProfileForm, setShowProfileForm] = useState(() => !state.profile);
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
      setShowProfileForm(true);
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
    setShowProfileForm(false);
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

  const latestWeightEntry = useMemo(
    () => getLatestWeightKg(state.weightsByDate),
    [state.weightsByDate]
  );

  const weightDriftKg = useMemo(() => {
    if (!state.profile || !latestWeightEntry) return 0;
    return round1(latestWeightEntry.weight - state.profile.weightKg);
  }, [state.profile, latestWeightEntry]);

  const handleSyncLatestWeight = () => {
    if (!state.profile || !latestWeightEntry) return;
    const updatedProfile: UserProfile = {
      ...state.profile,
      weightKg: latestWeightEntry.weight,
    };
    const result = applyCaloriePlan(updatedProfile);
    if (!result.errorKey) {
      setPlannerErrorKey("");
      setGoalErrorKey("");
      setAppliedCalories(result.targetCalories ?? null);
    }
  };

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
        <View style={styles.segmentBar}>
          {(
            [
              { key: "goals" as const, labelKey: "planTabGoals" as const },
              { key: "account" as const, labelKey: "planTabAccount" as const },
              { key: "data" as const, labelKey: "planTabData" as const },
            ] as const
          ).map((item) => {
            const active = subTab === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                onPress={() => setSubTab(item.key)}
                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {t(item.labelKey)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {subTab === "goals" ? (
          <>
            <AppCard style={styles.compactCard}>
              <View style={styles.headerRow}>
                <Text style={styles.headingNoMargin}>{t("plannerHeading")}</Text>
                {activePlanResult ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setShowProfileForm((prev) => !prev)}
                    style={({ pressed }) => [
                      styles.editPillBtn,
                      pressed && styles.editPillPressed,
                    ]}
                  >
                    <Text style={styles.editPillText}>
                      {t(showProfileForm ? "planHideProfileButton" : "planEditProfileButton")}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {activePlanResult && activePlanResult.goal ? (
                <View style={styles.summaryWrap}>
                  <View style={styles.metricsRow}>
                    <View style={[styles.metricTile, styles.metricTileHighlight]}>
                      <Text style={styles.metricLabel}>{t("planTargetLabel")}</Text>
                      <Text style={[styles.metricValue, styles.metricHighlightText]}>
                        {activePlanResult.targetCalories} {t("unitKcal")}
                      </Text>
                    </View>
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
                    <View style={styles.macroPillRow}>
                      <View
                        style={[
                          styles.macroPill,
                          { backgroundColor: MACRO_COLORS.protein.bg },
                        ]}
                      >
                        <Text style={[styles.macroPillText, { color: MACRO_COLORS.protein.text }]}>
                          {t("macroProteinShort")} {activePlanResult.macroTargets.proteinG}g
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.macroPill,
                          { backgroundColor: MACRO_COLORS.carbs.bg },
                        ]}
                      >
                        <Text style={[styles.macroPillText, { color: MACRO_COLORS.carbs.text }]}>
                          {t("macroCarbsShort")} {activePlanResult.macroTargets.carbsG}g
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.macroPill,
                          { backgroundColor: MACRO_COLORS.fat.bg },
                        ]}
                      >
                        <Text style={[styles.macroPillText, { color: MACRO_COLORS.fat.text }]}>
                          {t("macroFatShort")} {activePlanResult.macroTargets.fatG}g
                        </Text>
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : (
                <Text style={styles.intro}>{t("plannerDescription")}</Text>
              )}

              {state.profile && latestWeightEntry && Math.abs(weightDriftKg) >= 1 ? (
                <View style={styles.weightSyncBanner}>
                  <Text style={styles.weightSyncText}>
                    {t("planWeightSyncBanner", {
                      latest: latestWeightEntry.weight.toFixed(1),
                      profile: state.profile.weightKg.toFixed(1),
                    })}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={handleSyncLatestWeight}
                    style={({ pressed }) => [
                      styles.weightSyncBtn,
                      pressed && styles.primaryBtnPressed,
                    ]}
                  >
                    <Text style={styles.weightSyncBtnText}>
                      {t("planWeightSyncButton")}
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {showProfileForm ? (
                <View style={[styles.formWrap, activePlanResult && styles.formWrapDivider]}>
                  <View style={styles.twoColRow}>
                    <View style={[styles.field, styles.flex1]}>
                      <Text style={styles.label}>{t("sexLabel")}</Text>
                      <View style={styles.segmentedRow}>
                        {(["male", "female"] as const).map((option) => (
                          <Pressable
                            key={option}
                            accessibilityRole="button"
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
                    <View style={styles.chipWrap}>
                      {ACTIVITY_OPTIONS.map((opt) => {
                        const active = activity === opt.key;
                        return (
                          <Pressable
                            key={opt.key}
                            accessibilityRole="button"
                            onPress={() => handleQuickOptionChange({ activity: opt.key })}
                            style={[styles.choiceChip, active && styles.choiceChipActive]}
                          >
                            <Text
                              style={[styles.choiceText, active && styles.choiceTextActive]}
                            >
                              {t(opt.labelKey)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View style={styles.field}>
                    <Text style={styles.label}>{t("planGoalLabel")}</Text>
                    <View style={styles.chipWrap}>
                      {GOAL_OPTIONS.map((opt) => {
                        const active = goal === opt.key;
                        return (
                          <Pressable
                            key={opt.key}
                            accessibilityRole="button"
                            onPress={() => handleQuickOptionChange({ goal: opt.key })}
                            style={[styles.choiceChip, active && styles.choiceChipActive]}
                          >
                            <Text
                              style={[styles.choiceText, active && styles.choiceTextActive]}
                            >
                              {t(opt.labelKey)}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    onPress={handleApplyPlan}
                    style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
                  >
                    <Text style={styles.primaryBtnText}>{t("calculatePlanButton")}</Text>
                  </Pressable>

                  <Text style={styles.disclaimer}>{t("planFormulaDisclaimer")}</Text>
                </View>
              ) : null}

              {plannerErrorKey ? <Text style={styles.errorText}>{t(plannerErrorKey)}</Text> : null}

              {appliedCalories !== null ? (
                <View style={styles.statusBanner}>
                  <Text style={styles.statusBannerText}>
                    {t("planAppliedStatus", { calories: appliedCalories })}
                  </Text>
                </View>
              ) : null}

              <Pressable
                accessibilityRole="button"
                onPress={reopenOnboarding}
                style={({ pressed }) => [
                  styles.redoWizardLink,
                  pressed && styles.editPillPressed,
                ]}
              >
                <Text style={styles.redoWizardText}>
                  {t("planRedoOnboardingButton")}
                </Text>
              </Pressable>
            </AppCard>

            <AdaptiveTdeeCard staticTdee={activePlanResult?.tdee ?? null} />

            <AppCard style={styles.compactCard}>
              <Text style={styles.heading}>{t("goalOverrideHeading")}</Text>
              <View style={styles.twoColRowNoMargin}>
                <View style={[styles.overrideCol, styles.flex1]}>
                  <Text style={styles.labelCompact} numberOfLines={1}>
                    {t("goalInputLabel")}
                  </Text>
                  <View style={styles.goalRow}>
                    <TextInput
                      value={customGoalInput}
                      onChangeText={(val) => {
                        setCustomGoalInput(val);
                        if (goalErrorKey) setGoalErrorKey("");
                      }}
                      keyboardType="number-pad"
                      style={[styles.inputCompact, styles.flex1]}
                    />
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleSaveCustomGoal}
                      style={({ pressed }) => [
                        styles.saveMiniBtn,
                        pressed && styles.secondaryPressed,
                      ]}
                    >
                      <Text style={styles.saveMiniText}>{t("updateGoalButton")}</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={[styles.overrideCol, styles.flex1]}>
                  <Text style={styles.labelCompact} numberOfLines={1}>
                    {t("waterGoalLabel")}
                  </Text>
                  <View style={styles.goalRow}>
                    <TextInput
                      value={waterGoalInput}
                      onChangeText={(val) => {
                        setWaterGoalInput(val);
                        if (waterGoalErrorKey) setWaterGoalErrorKey("");
                        if (waterGoalStatusText) setWaterGoalStatusText("");
                      }}
                      keyboardType="number-pad"
                      style={[styles.inputCompact, styles.flex1]}
                    />
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleSaveWaterGoal}
                      style={({ pressed }) => [
                        styles.saveMiniBtn,
                        pressed && styles.secondaryPressed,
                      ]}
                    >
                      <Text style={styles.saveMiniText}>{t("updateGoalButton")}</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
              {goalErrorKey ? <Text style={styles.errorText}>{t(goalErrorKey)}</Text> : null}
              {waterGoalErrorKey ? (
                <Text style={styles.errorText}>{t(waterGoalErrorKey)}</Text>
              ) : null}
              {waterGoalStatusText ? (
                <View style={styles.statusBanner}>
                  <Text style={styles.statusBannerText}>{waterGoalStatusText}</Text>
                </View>
              ) : null}

              <View style={styles.eatBackSettingRow}>
                <View style={styles.eatBackTextCol}>
                  <Text style={styles.eatBackLabel}>
                    {t("exerciseEatBackToggleLabel")}
                  </Text>
                  <Text style={styles.eatBackHint}>
                    {t("exerciseEatBackToggleHint")}
                  </Text>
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
            </AppCard>
          </>
        ) : null}

        {subTab === "account" ? <CloudSyncCard /> : null}

        {subTab === "data" ? (
          <>
            <AppCard style={styles.compactCard}>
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

            <UpdateCheckCard />

            <AppCard style={styles.compactCard}>
              <Text style={styles.heading}>
                {__DEV__ ? t("demoDataHeading") : t("resetDataHeading")}
              </Text>
              <Text style={styles.intro}>
                {__DEV__ ? t("demoDataDescription") : t("resetDataDescription")}
              </Text>
              <View style={styles.demoRow}>
                {__DEV__ ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void handleLoadSample()}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      styles.flex1,
                      pressed && styles.secondaryPressed,
                    ]}
                  >
                    <Text style={styles.secondaryText}>{t("loadSampleButton")}</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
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
          </>
        ) : null}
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
    paddingBottom: 24,
  },
  inner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 10,
  },
  segmentBar: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.pill,
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 34,
    borderRadius: RADII.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  segmentBtnActive: {
    backgroundColor: COLORS.accent,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.muted,
  },
  segmentTextActive: {
    color: "#FFFFFF",
  },
  compactCard: {
    paddingVertical: 11,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  heading: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 8,
  },
  headingNoMargin: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  editPillBtn: {
    minHeight: 30,
    paddingHorizontal: 11,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  editPillPressed: {
    backgroundColor: "#D5EDE0",
  },
  editPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.accent,
  },
  redoWizardLink: {
    marginTop: 10,
    alignSelf: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  redoWizardText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
    textDecorationLine: "underline",
  },
  intro: {
    fontSize: 12,
    color: COLORS.muted,
    marginBottom: 10,
  },
  summaryWrap: {
    gap: 8,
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
    padding: 8,
    gap: 2,
  },
  metricTileHighlight: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  metricLabel: {
    fontSize: 10,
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
  weightSyncBanner: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    backgroundColor: COLORS.infoBg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  weightSyncText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.infoText,
  },
  weightSyncBtn: {
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  weightSyncBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  eatBackSettingRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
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
    color: COLORS.text,
  },
  eatBackHint: {
    fontSize: 11,
    color: COLORS.muted,
    lineHeight: 15,
  },
  toggleTrack: {
    width: 44,
    height: 26,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.trackBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 2,
    justifyContent: "center",
  },
  toggleTrackActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: RADII.pill,
    backgroundColor: "#FFFFFF",
  },
  toggleThumbActive: {
    alignSelf: "flex-end",
  },
  deltaNote: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
  },
  safetyNote: {
    fontSize: 12,
    color: COLORS.warning,
  },
  macroPillRow: {
    flexDirection: "row",
    gap: 6,
  },
  macroPill: {
    flex: 1,
    borderRadius: RADII.pill,
    paddingVertical: 5,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  macroPillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  formWrap: {
    gap: 8,
  },
  formWrapDivider: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 8,
  },
  twoColRowNoMargin: {
    flexDirection: "row",
    gap: 8,
  },
  overrideCol: {
    gap: 4,
  },
  field: {
    gap: 4,
  },
  flex1: {
    flex: 1,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.muted,
  },
  labelCompact: {
    fontSize: 11,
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
  inputCompact: {
    minHeight: 38,
    minWidth: 0,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 8,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  segmentedRow: {
    flexDirection: "row",
    gap: 6,
  },
  segBtn: {
    flex: 1,
    minHeight: 40,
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
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  segTextActive: {
    color: COLORS.accent,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  choiceChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  choiceChipActive: {
    backgroundColor: COLORS.accentSoft,
    borderColor: COLORS.accentBorder,
  },
  choiceText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
  },
  choiceTextActive: {
    color: COLORS.accent,
  },
  primaryBtn: {
    minHeight: 42,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
  },
  primaryBtnPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  disclaimer: {
    fontSize: 11,
    color: COLORS.muted,
  },
  errorText: {
    marginTop: 6,
    fontSize: 12,
    color: COLORS.danger,
  },
  statusBanner: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.accentSoft,
  },
  statusBannerText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.accent,
  },
  goalRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  saveMiniBtn: {
    minHeight: 38,
    paddingHorizontal: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  saveMiniText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  secondaryBtn: {
    minHeight: 42,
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
    fontSize: 13,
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
    minHeight: 42,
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
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.accent,
  },
  dangerBtn: {
    minHeight: 42,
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
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.danger,
  },
});

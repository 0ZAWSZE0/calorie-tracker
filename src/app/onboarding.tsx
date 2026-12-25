import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppCard } from "../components/AppCard";
import { CalorieRing } from "../components/CalorieRing";
import { SheetModal } from "../components/SheetModal";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useSync } from "../context/SyncContext";
import { useTracker } from "../context/TrackerContext";
import type { TranslationKey } from "../lib/i18n";
import { DEFAULT_FIBER_TARGET_G, WHO_SODIUM_LIMIT_MG } from "../lib/macros";
import {
  checkTargetWeightDirection,
  defaultGoalForDirection,
  directionForGoal,
  type GoalDirection,
  suggestWaterGoalMl,
} from "../lib/onboarding";
import {
  ACTIVITY_LEVELS,
  calculateCaloriePlan,
  validateProfile,
} from "../lib/planner";
import {
  MAX_WATER_GOAL_ML,
  MIN_WATER_GOAL_ML,
} from "../lib/water";
import {
  cmToFeetInches,
  displayWeightToKg,
  feetInchesToCm,
  formatWaterCompact,
  getWaterStepMl,
  getWeightUnitLabel,
  kgToDisplayWeight,
} from "../lib/units";
import {
  calculateGoalProjection,
  round1,
  sanitizeTargetWeight,
} from "../lib/weight";
import type {
  ActivityLevel,
  FitnessGoal,
  Sex,
  UserProfile,
} from "../types/tracker";

const TOTAL_FORM_STEPS = 4;

const ACTIVITY_ROWS: ReadonlyArray<{
  key: ActivityLevel;
  labelKey: TranslationKey;
  multiplier: string;
}> = [
  { key: "sedentary", labelKey: "activitySedentary", multiplier: `${ACTIVITY_LEVELS.sedentary}×` },
  { key: "light", labelKey: "activityLight", multiplier: `${ACTIVITY_LEVELS.light}×` },
  { key: "moderate", labelKey: "activityModerate", multiplier: `${ACTIVITY_LEVELS.moderate}×` },
  { key: "active", labelKey: "activityActive", multiplier: `${ACTIVITY_LEVELS.active}×` },
  { key: "extra", labelKey: "activityExtra", multiplier: `${ACTIVITY_LEVELS.extra}×` },
];

const GOAL_CARDS: ReadonlyArray<{
  key: GoalDirection;
  icon: "trending-down-outline" | "scale-outline" | "barbell-outline";
  titleKey: TranslationKey;
  descKey: TranslationKey;
}> = [
  {
    key: "lose",
    icon: "trending-down-outline",
    titleKey: "obGoalLoseTitle",
    descKey: "obGoalLoseDesc",
  },
  {
    key: "maintain",
    icon: "scale-outline",
    titleKey: "obGoalMaintainTitle",
    descKey: "obGoalMaintainDesc",
  },
  {
    key: "gain",
    icon: "barbell-outline",
    titleKey: "obGoalGainTitle",
    descKey: "obGoalGainDesc",
  },
];

function formatProjectedDate(iso: string, language: "en" | "zh-CN"): string {
  const parts = iso.split("-").map((p) => Number.parseInt(p, 10));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return iso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  if (!Number.isFinite(dt.getTime())) return iso;
  try {
    return dt.toLocaleDateString(language === "zh-CN" ? "zh-CN" : "en-US", {
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const {
    language,
    setLanguage,
    completeOnboarding,
    skipOnboarding,
    setUnitSystem,
    state,
    todayISO,
    t,
  } = useTracker();
  const {
    isConfigured,
    status: syncStatus,
    signIn,
    signUp,
  } = useSync();

  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [step, setStep] = useState(0);
  const [isCalculating, setIsCalculating] = useState(false);
  const calcTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const unitSystem = state.unitSystem;
  const isImperial = unitSystem === "imperial";
  const weightUnit = getWeightUnitLabel(unitSystem, t("unitKg"));
  const waterStepMl = getWaterStepMl(unitSystem);

  const [direction, setDirection] = useState<GoalDirection>("lose");
  const [goal, setGoal] = useState<FitnessGoal>("loseFast");
  const [sex, setSex] = useState<Sex>("female");
  const [ageStr, setAgeStr] = useState("");
  const [heightStr, setHeightStr] = useState("");
  const [heightFtStr, setHeightFtStr] = useState("");
  const [heightInStr, setHeightInStr] = useState("");
  const [weightStr, setWeightStr] = useState("");
  const [targetWeightStr, setTargetWeightStr] = useState("");
  const [activity, setActivity] = useState<ActivityLevel>("moderate");
  const [waterGoalMl, setWaterGoalMl] = useState(2000);
  const [waterTouched, setWaterTouched] = useState(false);
  const [startAsTrainingDay, setStartAsTrainingDay] = useState(false);
  const [bodyErrorKey, setBodyErrorKey] = useState<TranslationKey | "">("");

  const [authMode, setAuthMode] = useState<"signin" | "signup" | null>(null);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [awaitingSignInSync, setAwaitingSignInSync] = useState(false);

  useEffect(() => {
    return () => {
      if (calcTimerRef.current) clearTimeout(calcTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!awaitingSignInSync) return;
    if (state.hasCompletedOnboarding) {
      setAwaitingSignInSync(false);
      setAuthMode(null);
      return;
    }
    if (syncStatus === "synced") {
      setAwaitingSignInSync(false);
      setAuthNotice(t("obAuthNoCloudData"));
    } else if (syncStatus === "error") {
      setAwaitingSignInSync(false);
    }
  }, [awaitingSignInSync, state.hasCompletedOnboarding, syncStatus, t]);

  const parsedAge = ageStr.trim() === "" ? Number.NaN : Number(ageStr.trim());
  const parsedHeight = isImperial
    ? feetInchesToCm(
        heightFtStr.trim() === "" ? Number.NaN : Number(heightFtStr.trim()),
        heightInStr.trim() === "" ? 0 : Number(heightInStr.trim())
      )
    : heightStr.trim() === ""
      ? Number.NaN
      : Number(heightStr.trim());
  const parsedWeight = displayWeightToKg(
    weightStr.trim() === "" ? Number.NaN : Number(weightStr.trim()),
    unitSystem
  );
  const parsedTargetRaw =
    direction === "maintain" || targetWeightStr.trim() === ""
      ? null
      : displayWeightToKg(Number(targetWeightStr.trim()), unitSystem);
  const parsedTargetValid =
    parsedTargetRaw !== null && Number.isFinite(parsedTargetRaw)
      ? sanitizeTargetWeight(parsedTargetRaw)
      : null;

  const handleToggleUnit = (nextUnit: "metric" | "imperial") => {
    if (nextUnit === unitSystem) return;
    if (Number.isFinite(parsedHeight) && parsedHeight > 0) {
      if (nextUnit === "imperial") {
        const fi = cmToFeetInches(parsedHeight);
        setHeightFtStr(String(fi.feet));
        setHeightInStr(String(fi.inches));
      } else {
        setHeightStr(String(round1(parsedHeight)));
      }
    }
    if (Number.isFinite(parsedWeight) && parsedWeight > 0) {
      setWeightStr(String(kgToDisplayWeight(parsedWeight, nextUnit)));
    }
    if (parsedTargetValid !== null) {
      setTargetWeightStr(String(kgToDisplayWeight(parsedTargetValid, nextUnit)));
    }
    setUnitSystem(nextUnit);
  };

  const targetHint = useMemo(
    () =>
      checkTargetWeightDirection(
        direction,
        parsedWeight,
        parsedTargetValid
      ),
    [direction, parsedWeight, parsedTargetValid]
  );

  const candidateProfile: UserProfile = useMemo(
    () => ({
      sex,
      age: parsedAge,
      heightCm: parsedHeight,
      weightKg: parsedWeight,
      activity,
      goal,
    }),
    [sex, parsedAge, parsedHeight, parsedWeight, activity, goal]
  );

  const planPreview = useMemo(
    () => calculateCaloriePlan(candidateProfile),
    [candidateProfile]
  );

  const goalProjection = useMemo(() => {
    if (!planPreview.goal || !Number.isFinite(parsedWeight) || parsedTargetValid === null) {
      return null;
    }
    const proj = calculateGoalProjection(
      round1(parsedWeight),
      parsedTargetValid,
      planPreview.goal,
      todayISO
    );
    return proj.status === "onTrack" ? proj : null;
  }, [planPreview.goal, parsedWeight, parsedTargetValid, todayISO]);

  const handleSelectDirection = (nextDir: GoalDirection) => {
    setDirection(nextDir);
    if (directionForGoal(goal) !== nextDir) {
      setGoal(defaultGoalForDirection(nextDir));
    }
    if (nextDir === "maintain") {
      setTargetWeightStr("");
    }
  };

  const handleBodyContinue = () => {
    const err = validateProfile(candidateProfile);
    if (err) {
      setBodyErrorKey(err);
      return;
    }
    if (direction !== "maintain" && targetWeightStr.trim() !== "") {
      if (
        parsedTargetRaw === null ||
        !Number.isFinite(parsedTargetRaw) ||
        parsedTargetValid === null
      ) {
        setBodyErrorKey("errorWeightRange");
        return;
      }
    }
    setBodyErrorKey("");
    if (!waterTouched) {
      setWaterGoalMl(suggestWaterGoalMl(parsedWeight));
    }
    setStep(3);
  };

  const handleActivityContinue = () => {
    setStep(4);
    setIsCalculating(true);
    if (calcTimerRef.current) clearTimeout(calcTimerRef.current);
    calcTimerRef.current = setTimeout(() => {
      setIsCalculating(false);
      calcTimerRef.current = null;
    }, 600);
  };

  const handleBack = () => {
    if (step <= 0) return;
    if (calcTimerRef.current) {
      clearTimeout(calcTimerRef.current);
      calcTimerRef.current = null;
    }
    setIsCalculating(false);
    setStep((prev) => Math.max(0, prev - 1));
  };

  const handleStartTracking = () => {
    if (validateProfile(candidateProfile) !== "") {
      setStep(2);
      return;
    }
    completeOnboarding({
      profile: {
        sex,
        age: Math.round(parsedAge),
        heightCm: round1(parsedHeight),
        weightKg: round1(parsedWeight),
        activity,
        goal,
      },
      targetWeightKg: direction === "maintain" ? null : parsedTargetValid,
      waterGoalMl,
      todayISO,
      startAsTrainingDay,
    });
  };

  const adjustWaterGoal = (delta: number) => {
    setWaterTouched(true);
    setWaterGoalMl((prev) =>
      Math.max(MIN_WATER_GOAL_ML, Math.min(MAX_WATER_GOAL_ML, prev + delta))
    );
  };

  const openAuthModal = (mode: "signin" | "signup") => {
    setAuthMode(mode);
    setAuthError("");
    setAuthNotice("");
    setAwaitingSignInSync(false);
  };

  const handleAuthSubmit = async () => {
    const trimmedEmail = authEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@") || authPassword.length < 6) {
      setAuthError(t("errorCloudEmailPassword"));
      return;
    }
    setAuthBusy(true);
    setAuthError("");
    setAuthNotice("");
    try {
      if (authMode === "signin") {
        const res = await signIn(trimmedEmail, authPassword);
        if (res.error) {
          setAuthError(res.error);
        } else {
          setAuthPassword("");
          setAwaitingSignInSync(true);
        }
      } else {
        const res = await signUp(trimmedEmail, authPassword);
        if (res.error) {
          setAuthError(res.error);
        } else if (res.needsEmailConfirmation) {
          setAuthPassword("");
          setAuthNotice(t("cloudCheckEmailStatus"));
        } else {
          setAuthPassword("");
          setAuthMode(null);
          if (step === 4) {
            handleStartTracking();
          }
        }
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const paceOptions: ReadonlyArray<{
    goal: FitnessGoal;
    titleKey: TranslationKey;
    descKey: TranslationKey;
    recommended?: boolean;
  }> =
    direction === "lose"
      ? [
          {
            goal: "loseMild",
            titleKey: "obPaceLoseMildTitle",
            descKey: "obPaceLoseMildDesc",
          },
          {
            goal: "loseFast",
            titleKey: "obPaceLoseFastTitle",
            descKey: "obPaceLoseFastDesc",
            recommended: true,
          },
        ]
      : [
          {
            goal: "gainMild",
            titleKey: "obPaceGainMildTitle",
            descKey: "obPaceGainMildDesc",
            recommended: true,
          },
          {
            goal: "gainFast",
            titleKey: "obPaceGainFastTitle",
            descKey: "obPaceGainFastDesc",
          },
        ];

  const macroPercents = useMemo(() => {
    const m = planPreview.macroTargets;
    const total = planPreview.targetCalories ?? 0;
    if (!m || total <= 0) return { p: 0, c: 0, f: 0 };
    const pPct = Math.round(((m.proteinG * 4) / total) * 100);
    const fPct = Math.round(((m.fatG * 9) / total) * 100);
    const cPct = Math.max(0, 100 - pPct - fPct);
    return { p: pPct, c: cPct, f: fPct };
  }, [planPreview.macroTargets, planPreview.targetCalories]);

  const progressRatio = step > 0 ? Math.min(1, step / TOTAL_FORM_STEPS) : 0;
  const topPad = Math.max(insets.top, 12);
  const bottomPad = Math.max(insets.bottom, 16);

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={[styles.topChrome, { paddingTop: topPad }]}>
        <View style={styles.topChromeInner}>
          {step === 0 ? (
            <>
              <View style={styles.brandBadge}>
                <Ionicons name="leaf" size={16} color={colors.accent} />
                <Text style={styles.brandBadgeText}>{t("appTitle")}</Text>
              </View>
              <View style={styles.langPillWrap}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setLanguage("en")}
                  style={[
                    styles.langPillBtn,
                    language === "en" && styles.langPillBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.langPillText,
                      language === "en" && styles.langPillTextActive,
                    ]}
                  >
                    EN
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setLanguage("zh-CN")}
                  style={[
                    styles.langPillBtn,
                    language === "zh-CN" && styles.langPillBtnActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.langPillText,
                      language === "zh-CN" && styles.langPillTextActive,
                    ]}
                  >
                    中文
                  </Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("obBackAria")}
                onPress={handleBack}
                style={({ pressed }) => [
                  styles.backBtn,
                  pressed && styles.subtlePressed,
                ]}
              >
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </Pressable>

              <View style={styles.progressCol}>
                <Text style={styles.stepCounter}>
                  {t("obStepOf", { current: step, total: TOTAL_FORM_STEPS })}
                </Text>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.round(progressRatio * 100)}%` },
                    ]}
                  />
                </View>
              </View>

              {step < 4 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={skipOnboarding}
                  style={({ pressed }) => [
                    styles.skipTopBtn,
                    pressed && styles.subtlePressed,
                  ]}
                >
                  <Text style={styles.skipTopText}>{t("obSkipButton")}</Text>
                </Pressable>
              ) : (
                <View style={styles.skipPlaceholder} />
              )}
            </>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.inner}>
          {step === 0 ? (
            <View style={styles.welcomeWrap}>
              <View style={styles.previewRingWrap}>
                <CalorieRing
                  remainingKcal={1850}
                  percentRaw={72}
                  isOver={false}
                  colorOverride={colors.accent}
                  label={t("dailyGoalLabel")}
                  unit={t("unitKcal")}
                  size={112}
                  strokeWidth={10}
                />
              </View>

              <View style={styles.heroTextBlock}>
                <Text style={styles.heroTitle}>{t("obWelcomeTitle")}</Text>
                <Text style={styles.heroSubtitle}>{t("obWelcomeSubtitle")}</Text>
              </View>

              <View style={styles.bulletsStack}>
                {(
                  [
                    {
                      icon: "analytics-outline" as const,
                      title: "obBullet1Title" as const,
                      desc: "obBullet1Desc" as const,
                    },
                    {
                      icon: "restaurant-outline" as const,
                      title: "obBullet2Title" as const,
                      desc: "obBullet2Desc" as const,
                    },
                    {
                      icon: "shield-checkmark-outline" as const,
                      title: "obBullet3Title" as const,
                      desc: "obBullet3Desc" as const,
                    },
                  ] as const
                ).map((item) => (
                  <View key={item.title} style={styles.bulletCard}>
                    <View style={styles.bulletIconWrap}>
                      <Ionicons name={item.icon} size={20} color={colors.accent} />
                    </View>
                    <View style={styles.bulletTextCol}>
                      <Text style={styles.bulletTitle}>{t(item.title)}</Text>
                      <Text style={styles.bulletDesc}>{t(item.desc)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {step === 1 ? (
            <View style={styles.stepSection}>
              <Text style={styles.stepTitle}>{t("obGoalTitle")}</Text>
              <Text style={styles.stepSubtitle}>{t("obGoalSubtitle")}</Text>
              <View style={styles.goalCardsStack}>
                {GOAL_CARDS.map((card) => {
                  const active = direction === card.key;
                  return (
                    <Pressable
                      key={card.key}
                      accessibilityRole="button"
                      onPress={() => handleSelectDirection(card.key)}
                      style={({ pressed }) => [
                        styles.goalCard,
                        active && styles.goalCardActive,
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <View
                        style={[
                          styles.goalIconWrap,
                          active && styles.goalIconWrapActive,
                        ]}
                      >
                        <Ionicons
                          name={card.icon}
                          size={22}
                          color={active ? "#FFFFFF" : colors.accent}
                        />
                      </View>
                      <View style={styles.goalTextCol}>
                        <Text
                          style={[
                            styles.goalTitle,
                            active && styles.goalTitleActive,
                          ]}
                        >
                          {t(card.titleKey)}
                        </Text>
                        <Text style={styles.goalDesc}>{t(card.descKey)}</Text>
                      </View>
                      <Ionicons
                        name={active ? "checkmark-circle" : "ellipse-outline"}
                        size={22}
                        color={active ? colors.accent : colors.border}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.stepSection}>
              <Text style={styles.stepTitle}>{t("obBodyTitle")}</Text>
              <Text style={styles.stepSubtitle}>{t("obBodySubtitle")}</Text>

              <AppCard style={styles.formCard}>
                <View style={styles.field}>
                  <Text style={styles.label}>{t("prefsUnitsLabel")}</Text>
                  <View style={styles.twoColRow}>
                    {(
                      [
                        { key: "metric" as const, labelKey: "prefsUnitsMetric" as const },
                        { key: "imperial" as const, labelKey: "prefsUnitsImperial" as const },
                      ] as const
                    ).map((opt) => {
                      const active = unitSystem === opt.key;
                      return (
                        <Pressable
                          key={opt.key}
                          accessibilityRole="button"
                          onPress={() => handleToggleUnit(opt.key)}
                          style={[styles.sexBtn, active && styles.sexBtnActive]}
                        >
                          <Text style={[styles.sexBtnText, active && styles.sexBtnTextActive]}>
                            {t(opt.labelKey)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.field}>
                  <Text style={styles.label}>{t("sexLabel")}</Text>
                  <View style={styles.twoColRow}>
                    {(["female", "male"] as const).map((option) => {
                      const active = sex === option;
                      return (
                        <Pressable
                          key={option}
                          accessibilityRole="button"
                          onPress={() => {
                            setSex(option);
                            if (bodyErrorKey) setBodyErrorKey("");
                          }}
                          style={[
                            styles.sexBtn,
                            active && styles.sexBtnActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.sexBtnText,
                              active && styles.sexBtnTextActive,
                            ]}
                          >
                            {t(option === "male" ? "sexMale" : "sexFemale")}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.microHint}>{t("obSexHint")}</Text>
                </View>

                <View style={styles.twoColRow}>
                  <View style={[styles.field, styles.flexMin0]}>
                    <Text style={styles.label}>{t("ageLabel")}</Text>
                    <TextInput
                      value={ageStr}
                      onChangeText={(val) => {
                        setAgeStr(val);
                        if (bodyErrorKey) setBodyErrorKey("");
                      }}
                      keyboardType="number-pad"
                      placeholder={t("agePlaceholder")}
                      placeholderTextColor={colors.muted}
                      style={styles.input}
                    />
                  </View>

                  <View style={[styles.field, styles.flexMin0]}>
                    <Text style={styles.label}>
                      {isImperial ? t("heightImperialLabel") : t("heightLabel")}
                    </Text>
                    {isImperial ? (
                      <View style={styles.twoColRow}>
                        <TextInput
                          value={heightFtStr}
                          onChangeText={(val) => {
                            setHeightFtStr(val);
                            if (bodyErrorKey) setBodyErrorKey("");
                          }}
                          keyboardType="number-pad"
                          placeholder="ft"
                          placeholderTextColor={colors.muted}
                          style={[styles.input, styles.flexMin0]}
                        />
                        <TextInput
                          value={heightInStr}
                          onChangeText={(val) => {
                            setHeightInStr(val);
                            if (bodyErrorKey) setBodyErrorKey("");
                          }}
                          keyboardType="decimal-pad"
                          placeholder="in"
                          placeholderTextColor={colors.muted}
                          style={[styles.input, styles.flexMin0]}
                        />
                      </View>
                    ) : (
                      <TextInput
                        value={heightStr}
                        onChangeText={(val) => {
                          setHeightStr(val);
                          if (bodyErrorKey) setBodyErrorKey("");
                        }}
                        keyboardType="decimal-pad"
                        placeholder={t("heightPlaceholder")}
                        placeholderTextColor={colors.muted}
                        style={styles.input}
                      />
                    )}
                  </View>
                </View>

                <View style={styles.twoColRow}>
                  <View style={[styles.field, styles.flexMin0]}>
                    <Text style={styles.label}>
                      {isImperial
                        ? `${t("weightLabel").replace(/\(.*\)|（.*）/g, "").trim()} (lb)`
                        : t("weightLabel")}
                    </Text>
                    <TextInput
                      value={weightStr}
                      onChangeText={(val) => {
                        setWeightStr(val);
                        if (bodyErrorKey) setBodyErrorKey("");
                      }}
                      keyboardType="decimal-pad"
                      placeholder={isImperial ? "e.g., 150" : t("weightPlaceholder")}
                      placeholderTextColor={colors.muted}
                      style={styles.input}
                    />
                  </View>

                  {direction !== "maintain" ? (
                    <View style={[styles.field, styles.flexMin0]}>
                      <Text style={styles.label} numberOfLines={1}>
                        {isImperial
                          ? `${t("obTargetWeightOptional").replace(/\(.*\)|（.*）/g, "").trim()} (lb)`
                          : t("obTargetWeightOptional")}
                      </Text>
                      <TextInput
                        value={targetWeightStr}
                        onChangeText={(val) => {
                          setTargetWeightStr(val);
                          if (bodyErrorKey) setBodyErrorKey("");
                        }}
                        keyboardType="decimal-pad"
                        placeholder={isImperial ? "e.g., 140" : t("weightPlaceholder")}
                        placeholderTextColor={colors.muted}
                        style={styles.input}
                      />
                    </View>
                  ) : null}
                </View>

                {targetHint !== "ok" ? (
                  <View style={styles.hintBanner}>
                    <Ionicons
                      name="information-circle-outline"
                      size={16}
                      color={colors.warning}
                    />
                    <Text style={styles.hintBannerText}>
                      {t(
                        targetHint === "shouldGain"
                          ? "obTargetHintShouldGain"
                          : targetHint === "shouldLose"
                            ? "obTargetHintShouldLose"
                            : "obTargetHintEqual"
                      )}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        if (targetHint === "shouldGain") {
                          handleSelectDirection("gain");
                        } else if (targetHint === "shouldLose") {
                          handleSelectDirection("lose");
                        } else {
                          handleSelectDirection("maintain");
                        }
                      }}
                      style={({ pressed }) => [
                        styles.switchGoalBtn,
                        pressed && styles.subtlePressed,
                      ]}
                    >
                      <Text style={styles.switchGoalText}>
                        {t("obSwitchGoalButton")}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {bodyErrorKey ? (
                  <Text style={styles.errorText}>{t(bodyErrorKey)}</Text>
                ) : null}
              </AppCard>
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.stepSection}>
              <Text style={styles.stepTitle}>{t("obActivityTitle")}</Text>
              <Text style={styles.stepSubtitle}>{t("obActivitySubtitle")}</Text>

              <View style={styles.activityList}>
                {ACTIVITY_ROWS.map((row) => {
                  const active = activity === row.key;
                  return (
                    <Pressable
                      key={row.key}
                      accessibilityRole="button"
                      onPress={() => setActivity(row.key)}
                      style={({ pressed }) => [
                        styles.activityRow,
                        active && styles.activityRowActive,
                        pressed && styles.cardPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.activityRowText,
                          active && styles.activityRowTextActive,
                        ]}
                      >
                        {t(row.labelKey)}
                      </Text>
                      <View
                        style={[
                          styles.multiplierBadge,
                          active && styles.multiplierBadgeActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.multiplierText,
                            active && styles.multiplierTextActive,
                          ]}
                        >
                          {row.multiplier}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              {direction !== "maintain" ? (
                <View style={styles.subBlock}>
                  <Text style={styles.subBlockLabel}>{t("obPaceLabel")}</Text>
                  <View style={styles.twoColRow}>
                    {paceOptions.map((opt) => {
                      const active = goal === opt.goal;
                      return (
                        <Pressable
                          key={opt.goal}
                          accessibilityRole="button"
                          onPress={() => setGoal(opt.goal)}
                          style={({ pressed }) => [
                            styles.paceCard,
                            active && styles.paceCardActive,
                            pressed && styles.cardPressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.paceTitle,
                              active && styles.paceTitleActive,
                            ]}
                          >
                            {t(opt.titleKey)}
                          </Text>
                          <Text style={styles.paceDesc}>{t(opt.descKey)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <AppCard style={styles.prefCard}>
                <View style={styles.waterPrefRow}>
                  <View style={styles.prefTextCol}>
                    <View style={styles.prefTitleRow}>
                      <Ionicons
                        name="water-outline"
                        size={16}
                        color={theme.waterColors.primary}
                      />
                      <Text style={styles.prefTitle}>
                        {t("obWaterSuggestTitle")}
                      </Text>
                    </View>
                    <Text style={styles.prefDesc}>
                      {t("obWaterSuggestDesc")}
                    </Text>
                  </View>
                  <View style={styles.stepperWrap}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={isImperial ? "-8 oz" : "-250 ml"}
                      onPress={() => adjustWaterGoal(-waterStepMl)}
                      style={({ pressed }) => [
                        styles.stepCircleBtn,
                        pressed && styles.subtlePressed,
                      ]}
                    >
                      <Ionicons name="remove" size={16} color={colors.text} />
                    </Pressable>
                    <Text style={styles.waterValText}>
                      {formatWaterCompact(waterGoalMl, unitSystem)}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={isImperial ? "+8 oz" : "+250 ml"}
                      onPress={() => adjustWaterGoal(waterStepMl)}
                      style={({ pressed }) => [
                        styles.stepCircleBtn,
                        pressed && styles.subtlePressed,
                      ]}
                    >
                      <Ionicons name="add" size={16} color={colors.text} />
                    </Pressable>
                  </View>
                </View>

                <View style={styles.trainingDivider} />

                <View style={styles.trainingRow}>
                  <View style={styles.prefTextCol}>
                    <View style={styles.prefTitleRow}>
                      <Ionicons
                        name="barbell-outline"
                        size={16}
                        color={colors.infoText}
                      />
                      <Text style={styles.prefTitle}>
                        {t("obTrainingTodayLabel")}
                      </Text>
                    </View>
                    <Text style={styles.prefDesc}>
                      {t("obTrainingTodayDesc")}
                    </Text>
                  </View>
                      <Pressable
                        accessibilityRole="switch"
                        accessibilityState={{ checked: startAsTrainingDay }}
                        accessibilityLabel={t("obTrainingTodayLabel")}
                        onPress={() => setStartAsTrainingDay((prev) => !prev)}
                        style={[
                          styles.toggleTrack,
                          startAsTrainingDay && styles.toggleTrackActive,
                        ]}
                      >
                        <View
                          style={[
                            styles.toggleThumb,
                            startAsTrainingDay && styles.toggleThumbActive,
                          ]}
                        />
                      </Pressable>
                </View>
              </AppCard>
            </View>
          ) : null}

          {step === 4 ? (
            isCalculating ? (
              <View style={styles.calcWrap}>
                <ActivityIndicator size="large" color={colors.accent} />
                <Text style={styles.calcText}>{t("obCalculatingText")}</Text>
              </View>
            ) : (
              <View style={styles.stepSection}>
                <Text style={styles.stepTitle}>{t("obRevealTitle")}</Text>
                <Text style={styles.stepSubtitle}>{t("obRevealSubtitle")}</Text>

                {planPreview.targetCalories ? (
                  <AppCard style={styles.revealCard}>
                    <View style={styles.revealRingWrap}>
                      <CalorieRing
                        remainingKcal={planPreview.targetCalories}
                        percentRaw={100}
                        isOver={false}
                        colorOverride={colors.accent}
                        label={t("dailyGoalLabel")}
                        unit={t("unitKcal")}
                        size={142}
                        strokeWidth={12}
                      />
                    </View>

                    <View style={styles.revealMetricsRow}>
                      <View style={styles.revealMetricTile}>
                        <Text style={styles.revealMetricLabel}>
                          {t("planBmrLabel")}
                        </Text>
                        <Text style={styles.revealMetricValue}>
                          {planPreview.bmr} {t("unitKcal")}
                        </Text>
                      </View>
                      <View style={styles.revealMetricTile}>
                        <Text style={styles.revealMetricLabel}>
                          {t("planTdeeLabel")}
                        </Text>
                        <Text style={styles.revealMetricValue}>
                          {planPreview.tdee} {t("unitKcal")}
                        </Text>
                      </View>
                      <View style={styles.revealMetricTile}>
                        <Text style={styles.revealMetricLabel}>
                          {t("obRevealOffsetLabel")}
                        </Text>
                        <Text
                          style={[
                            styles.revealMetricValue,
                            (planPreview.actualOffset ?? 0) !== 0 &&
                              styles.offsetAccent,
                          ]}
                        >
                          {(planPreview.actualOffset ?? 0) > 0
                            ? `+${planPreview.actualOffset}`
                            : `${planPreview.actualOffset ?? 0}`}{" "}
                          {t("unitKcal")}
                        </Text>
                      </View>
                    </View>

                    {planPreview.safetyFloorApplied && planPreview.safetyFloor ? (
                      <View style={styles.safetyPill}>
                        <Ionicons
                          name="shield-checkmark-outline"
                          size={15}
                          color={colors.warning}
                        />
                        <Text style={styles.safetyPillText}>
                          {t("planSafetyNote", {
                            floor: planPreview.safetyFloor,
                          })}
                        </Text>
                      </View>
                    ) : null}

                    {planPreview.macroTargets ? (
                      <View style={styles.macroRow}>
                        <View
                          style={[
                            styles.macroTile,
                            { backgroundColor: theme.macroColors.protein.bg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.macroLabel,
                              { color: theme.macroColors.protein.text },
                            ]}
                          >
                            {t("macroProteinShort")}
                          </Text>
                          <Text
                            style={[
                              styles.macroGrams,
                              { color: theme.macroColors.protein.text },
                            ]}
                          >
                            {planPreview.macroTargets.proteinG}g
                          </Text>
                          <Text style={styles.macroPct}>{macroPercents.p}%</Text>
                        </View>
                        <View
                          style={[
                            styles.macroTile,
                            { backgroundColor: theme.macroColors.carbs.bg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.macroLabel,
                              { color: theme.macroColors.carbs.text },
                            ]}
                          >
                            {t("macroCarbsShort")}
                          </Text>
                          <Text
                            style={[
                              styles.macroGrams,
                              { color: theme.macroColors.carbs.text },
                            ]}
                          >
                            {planPreview.macroTargets.carbsG}g
                          </Text>
                          <Text style={styles.macroPct}>{macroPercents.c}%</Text>
                        </View>
                        <View
                          style={[
                            styles.macroTile,
                            { backgroundColor: theme.macroColors.fat.bg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.macroLabel,
                              { color: theme.macroColors.fat.text },
                            ]}
                          >
                            {t("macroFatShort")}
                          </Text>
                          <Text
                            style={[
                              styles.macroGrams,
                              { color: theme.macroColors.fat.text },
                            ]}
                          >
                            {planPreview.macroTargets.fatG}g
                          </Text>
                          <Text style={styles.macroPct}>{macroPercents.f}%</Text>
                        </View>
                      </View>
                    ) : null}

                    <View style={styles.nutrientsChipsRow}>
                      <View style={styles.nutrientChip}>
                        <Ionicons
                          name="water-outline"
                          size={13}
                          color={theme.waterColors.primary}
                        />
                        <Text style={styles.nutrientChipText}>
                          {formatWaterCompact(waterGoalMl, unitSystem)}
                        </Text>
                      </View>
                      <View style={styles.nutrientChip}>
                        <Ionicons
                          name="nutrition-outline"
                          size={13}
                          color={colors.accent}
                        />
                        <Text style={styles.nutrientChipText}>
                          {t("obRevealFiberChip", { g: DEFAULT_FIBER_TARGET_G })}
                        </Text>
                      </View>
                      <View style={styles.nutrientChip}>
                        <Ionicons
                          name="sparkles-outline"
                          size={13}
                          color={colors.muted}
                        />
                        <Text style={styles.nutrientChipText}>
                          {t("obRevealSodiumChip", { mg: WHO_SODIUM_LIMIT_MG })}
                        </Text>
                      </View>
                    </View>

                    {goalProjection &&
                    goalProjection.projectedDate &&
                    goalProjection.estimatedDays !== null &&
                    parsedTargetValid !== null ? (
                      <View style={styles.etaBanner}>
                        <Ionicons
                          name="calendar-outline"
                          size={16}
                          color={colors.accent}
                        />
                        <Text style={styles.etaText}>
                          {t("obRevealEtaTextUnit", {
                            target: kgToDisplayWeight(parsedTargetValid, unitSystem).toFixed(1),
                            unit: weightUnit,
                            date: formatProjectedDate(
                              goalProjection.projectedDate,
                              language
                            ),
                            days: goalProjection.estimatedDays,
                          })}
                        </Text>
                      </View>
                    ) : null}

                    <Text style={styles.adaptiveNote}>
                      {t("obRevealAdaptiveNote")}
                    </Text>
                  </AppCard>
                ) : null}
              </View>
            )
          ) : null}
        </View>
      </ScrollView>

      {!isCalculating ? (
        <View style={[styles.footer, { paddingBottom: bottomPad }]}>
          <View style={styles.footerInner}>
            {step === 0 ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setStep(1)}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && styles.primaryBtnPressed,
                  ]}
                >
                  <Text style={styles.primaryBtnText}>
                    {t("obCreatePlanButton")}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={skipOnboarding}
                  style={({ pressed }) => [
                    styles.textLinkBtn,
                    pressed && styles.subtlePressed,
                  ]}
                >
                  <Text style={styles.textLinkLabel}>
                    {t("obSkipDefaultLink")}
                  </Text>
                </Pressable>
                {isConfigured ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openAuthModal("signin")}
                    style={({ pressed }) => [
                      styles.accountLinkBtn,
                      pressed && styles.subtlePressed,
                    ]}
                  >
                    <Text style={styles.accountLinkText}>
                      {t("obHaveAccountLink")}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : step === 1 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setStep(2)}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.primaryBtnPressed,
                ]}
              >
                <Text style={styles.primaryBtnText}>
                  {t("obContinueButton")}
                </Text>
              </Pressable>
            ) : step === 2 ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleBodyContinue}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.primaryBtnPressed,
                ]}
              >
                <Text style={styles.primaryBtnText}>
                  {t("obContinueButton")}
                </Text>
              </Pressable>
            ) : step === 3 ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleActivityContinue}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.primaryBtnPressed,
                ]}
              >
                <Text style={styles.primaryBtnText}>
                  {t("obContinueButton")}
                </Text>
              </Pressable>
            ) : (
              <>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleStartTracking}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    pressed && styles.primaryBtnPressed,
                  ]}
                >
                  <Text style={styles.primaryBtnText}>
                    {t("obStartTrackingButton")}
                  </Text>
                </Pressable>
                {isConfigured ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openAuthModal("signup")}
                    style={({ pressed }) => [
                      styles.secondaryOutlineBtn,
                      pressed && styles.subtlePressed,
                    ]}
                  >
                    <Ionicons
                      name="cloud-upload-outline"
                      size={16}
                      color={colors.accent}
                    />
                    <Text style={styles.secondaryOutlineText}>
                      {t("obBackupAccountButton")}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        </View>
      ) : null}

      <SheetModal
        visible={authMode !== null}
        title={t(
          authMode === "signin"
            ? "obAuthSheetTitleSignIn"
            : "obAuthSheetTitleSignUp"
        )}
        closeLabel={t("cancelButton")}
        onClose={() => {
          setAuthMode(null);
          setAwaitingSignInSync(false);
        }}
      >
        <View style={styles.authStack}>
          <View style={styles.field}>
            <Text style={styles.label}>{t("cloudEmailLabel")}</Text>
            <TextInput
              value={authEmail}
              onChangeText={(val) => {
                setAuthEmail(val);
                if (authError) setAuthError("");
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
              value={authPassword}
              onChangeText={(val) => {
                setAuthPassword(val);
                if (authError) setAuthError("");
              }}
              placeholder={t("cloudPasswordPlaceholder")}
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              style={styles.input}
            />
          </View>

          {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
          {authNotice ? (
            <View style={styles.authNoticeBox}>
              <Text style={styles.authNoticeText}>{authNotice}</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            disabled={authBusy || awaitingSignInSync}
            onPress={() => void handleAuthSubmit()}
            style={({ pressed }) => [
              styles.primaryBtn,
              (authBusy || awaitingSignInSync) && styles.btnDisabled,
              pressed && !authBusy && styles.primaryBtnPressed,
            ]}
          >
            <Text style={styles.primaryBtnText}>
              {authBusy || awaitingSignInSync
                ? t("cloudWorkingButton")
                : t(
                    authMode === "signin"
                      ? "cloudSignInButton"
                      : "cloudSignUpButton"
                  )}
            </Text>
          </Pressable>
        </View>
      </SheetModal>
    </KeyboardAvoidingView>
  );
}

const createStyles = ({ colors, macroColors, waterColors }: AppTheme) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  topChrome: {
    backgroundColor: colors.bg,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  topChromeInner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 40,
  },
  brandBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  brandBadgeText: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.text,
  },
  langPillWrap: {
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.pill,
    padding: 2,
    gap: 2,
  },
  langPillBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  langPillBtnActive: {
    backgroundColor: colors.accent,
  },
  langPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.muted,
  },
  langPillTextActive: {
    color: colors.onAccent,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  progressCol: {
    flex: 1,
    gap: 4,
    paddingHorizontal: 4,
  },
  stepCounter: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.muted,
    textAlign: "center",
  },
  progressTrack: {
    height: 6,
    borderRadius: RADII.pill,
    backgroundColor: colors.trackBg,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: RADII.pill,
    backgroundColor: colors.accent,
  },
  skipTopBtn: {
    minWidth: 44,
    minHeight: 36,
    paddingHorizontal: 8,
    borderRadius: RADII.pill,
    justifyContent: "center",
    alignItems: "center",
  },
  skipTopText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
  },
  skipPlaceholder: {
    width: 44,
  },
  subtlePressed: {
    opacity: 0.72,
  },
  cardPressed: {
    opacity: 0.9,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
  },
  inner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  welcomeWrap: {
    gap: 18,
    paddingTop: 10,
  },
  previewRingWrap: {
    alignSelf: "center",
    padding: 12,
    borderRadius: RADII.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroTextBlock: {
    gap: 8,
    alignItems: "center",
  },
  heroTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
    lineHeight: 31,
  },
  heroSubtitle: {
    fontSize: 14,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 20,
    paddingHorizontal: 8,
  },
  bulletsStack: {
    gap: 10,
  },
  bulletCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 13,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  bulletIconWrap: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    backgroundColor: colors.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  bulletTextCol: {
    flex: 1,
    gap: 2,
  },
  bulletTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },
  bulletDesc: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 17,
  },
  stepSection: {
    gap: 12,
    paddingTop: 4,
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.text,
  },
  stepSubtitle: {
    fontSize: 13,
    color: colors.muted,
    lineHeight: 19,
    marginTop: -6,
  },
  goalCardsStack: {
    gap: 10,
    marginTop: 4,
  },
  goalCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  goalCardActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  goalIconWrap: {
    width: 42,
    height: 42,
    borderRadius: RADII.md,
    backgroundColor: colors.accentSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  goalIconWrapActive: {
    backgroundColor: colors.accent,
  },
  goalTextCol: {
    flex: 1,
    gap: 2,
  },
  goalTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  goalTitleActive: {
    color: colors.accent,
  },
  goalDesc: {
    fontSize: 12,
    color: colors.muted,
    lineHeight: 17,
  },
  formCard: {
    gap: 12,
    paddingVertical: 14,
  },
  field: {
    gap: 5,
  },
  flexMin0: {
    flex: 1,
    minWidth: 0,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.muted,
  },
  microHint: {
    fontSize: 11,
    color: colors.muted,
    lineHeight: 15,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 10,
  },
  sexBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  sexBtnActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  sexBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  sexBtnTextActive: {
    color: colors.accent,
    fontWeight: "700",
  },
  input: {
    minHeight: 44,
    minWidth: 0,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  hintBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.warningBg,
  },
  hintBannerText: {
    flex: 1,
    fontSize: 12,
    color: colors.warningStrongText,
    lineHeight: 16,
  },
  switchGoalBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: "#F59E0B",
    backgroundColor: colors.onAccent,
  },
  switchGoalText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.warningText,
  },
  errorText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.danger,
  },
  activityList: {
    gap: 8,
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  activityRowActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  activityRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  activityRowTextActive: {
    color: colors.accent,
    fontWeight: "700",
  },
  multiplierBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  multiplierBadgeActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  multiplierText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.muted,
  },
  multiplierTextActive: {
    color: colors.onAccent,
  },
  subBlock: {
    gap: 6,
    marginTop: 2,
  },
  subBlockLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  paceCard: {
    flex: 1,
    padding: 11,
    borderRadius: RADII.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 4,
  },
  paceCardActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  paceTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.text,
  },
  paceTitleActive: {
    color: colors.accent,
  },
  paceDesc: {
    fontSize: 11,
    color: colors.muted,
    lineHeight: 15,
  },
  prefCard: {
    gap: 12,
    paddingVertical: 12,
  },
  waterPrefRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  prefTextCol: {
    flex: 1,
    gap: 2,
  },
  prefTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  prefTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  prefDesc: {
    fontSize: 11,
    color: colors.muted,
    lineHeight: 15,
  },
  stepperWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  stepCircleBtn: {
    width: 30,
    height: 30,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  waterValText: {
    minWidth: 58,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "800",
    color: waterColors.primary,
  },
  trainingDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  trainingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  toggleTrack: {
    width: 48,
    height: 28,
    borderRadius: RADII.pill,
    padding: 3,
    backgroundColor: colors.trackBg,
    borderWidth: 1,
    borderColor: colors.border,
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
    alignSelf: "flex-start",
  },
  toggleThumbActive: {
    alignSelf: "flex-end",
  },
  calcWrap: {
    paddingVertical: 90,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  calcText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.muted,
    textAlign: "center",
    paddingHorizontal: 16,
  },
  revealCard: {
    gap: 12,
    paddingVertical: 16,
  },
  revealRingWrap: {
    alignItems: "center",
    paddingVertical: 2,
  },
  revealMetricsRow: {
    flexDirection: "row",
    gap: 8,
  },
  revealMetricTile: {
    flex: 1,
    padding: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    gap: 2,
    alignItems: "center",
  },
  revealMetricLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.muted,
    textAlign: "center",
  },
  revealMetricValue: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  offsetAccent: {
    color: colors.accent,
  },
  safetyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.warningBg,
  },
  safetyPillText: {
    flex: 1,
    fontSize: 12,
    color: colors.warningStrongText,
    lineHeight: 16,
  },
  macroRow: {
    flexDirection: "row",
    gap: 8,
  },
  macroTile: {
    flex: 1,
    borderRadius: RADII.md,
    paddingVertical: 9,
    paddingHorizontal: 6,
    alignItems: "center",
    gap: 2,
  },
  macroLabel: {
    fontSize: 11,
    fontWeight: "700",
  },
  macroGrams: {
    fontSize: 16,
    fontWeight: "800",
  },
  macroPct: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.muted,
  },
  nutrientsChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    justifyContent: "center",
  },
  nutrientChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  nutrientChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.text,
  },
  etaBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
  },
  etaText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
    lineHeight: 17,
  },
  adaptiveNote: {
    fontSize: 11,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 16,
  },
  footer: {
    backgroundColor: colors.bg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  footerInner: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 8,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADII.md,
    backgroundColor: colors.accent,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  primaryBtnPressed: {
    backgroundColor: colors.accentPressed,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: colors.onAccent,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  textLinkBtn: {
    minHeight: 34,
    justifyContent: "center",
    alignItems: "center",
  },
  textLinkLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted,
  },
  accountLinkBtn: {
    minHeight: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  accountLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.accent,
  },
  secondaryOutlineBtn: {
    minHeight: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoft,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  secondaryOutlineText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.accent,
  },
  authStack: {
    gap: 12,
    paddingBottom: 6,
  },
  authNoticeBox: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  authNoticeText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
    lineHeight: 17,
  },
});

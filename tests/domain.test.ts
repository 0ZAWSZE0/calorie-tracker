import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  estimateAdaptiveTdee,
  shouldShowAdaptiveCheckInPrompt,
} from "../src/lib/adaptiveTdee";
import {
  AUTO_UPDATE_CHECK_COOLDOWN_MS,
  checkRemoteVersion,
  classifyVersionUpdate,
  compareSemver,
  DEFAULT_RELEASES_PAGE_URL,
  isSafeHttpUrl,
  isVersionNewer,
  parseSemver,
  shouldPromptForUpdate,
  shouldRunAutoCheck,
  validateRemoteVersionPayload,
} from "../src/lib/appUpdates";
import {
  parseBackupJson,
  serializeBackupJson,
  serializeMealsCsv,
  serializeWeightsCsv,
} from "../src/lib/backup";
import {
  buildMonthCalendar,
  calculateLoggingStreak,
  isMinorOverage,
  isWithinToleranceBand,
  resolveDayGoal,
} from "../src/lib/calendar";
import { rowsToTrackerState, trackerStateToRows } from "../src/lib/cloudSync";
import {
  buildTargetMealSignatureSet,
  cloneMealEntries,
  getPreviousDayMealsSummary,
  hasAllCopiedMeals,
} from "../src/lib/copyMeals";
import {
  calculateRecipeSummary,
  customFoodToStarterItem,
  sanitizeCustomFoods,
} from "../src/lib/customFoods";
import {
  clampDateToToday,
  isFutureISODate,
  shiftISODate,
  shiftMonthKey,
  suggestMealCategoryByHour,
} from "../src/lib/date";
import {
  estimateExerciseCalories,
  sanitizeExerciseByDate,
  sumDayExerciseCalories,
  validateExerciseInput,
} from "../src/lib/exercise";
import {
  adjustFastingStartTime,
  calculateFastingProgress,
  completeFastingSession,
  discardActiveFast,
  formatDurationHM,
  sanitizeFastingState,
} from "../src/lib/fasting";
import {
  FOOD_GROUPS,
  scaleFoodByGrams,
  scaleStarterFood,
  searchFoodLibrary,
  STARTER_FOOD_LIBRARY,
} from "../src/lib/foodLibrary";
import { classifyGi, getFoodGiInfo, getFoodMicrosPer100g } from "../src/lib/foodMeta";
import { detectInitialLanguage, TRANSLATIONS, translate } from "../src/lib/i18n";
import { calculateWeeklyInsight } from "../src/lib/insights";
import {
  analyzeNutritionLabel,
  applyMacroCycling,
  calculateMacroTargets,
  calculateProteinDensity,
  classifyProteinDensity,
  hasMacroValues,
  parseMacroInputs,
  sanitizeOptionalMacros,
  scaleMealDraftValues,
  sumDayMacros,
} from "../src/lib/macros";
import {
  sanitizeMeasurementsMap,
  summarizeMeasurements,
} from "../src/lib/measurements";
import {
  buildComboFromEntries,
  cloneComboToMealEntries,
  sanitizeSavedMeals,
  summarizeComboNutrition,
} from "../src/lib/mealTemplates";
import { calculateCaloriePlan } from "../src/lib/planner";
import {
  parseQuickMealBatch,
  parseQuickMealText,
  splitQuickMealClauses,
} from "../src/lib/quickParse";
import {
  createDefaultSyncMeta,
  localStore,
  sanitizeSyncMeta,
  SQLITE_SCHEMA_SQL,
} from "../src/lib/localStore";
import {
  buildOnboardingCommitState,
  checkTargetWeightDirection,
  defaultGoalForDirection,
  directionForGoal,
  shouldInferOnboardingComplete,
  suggestWaterGoalMl,
} from "../src/lib/onboarding";
import {
  createEmptyTrackerState,
  loadTrackerState,
  sanitizeTrackerState,
} from "../src/lib/storage";
import {
  markSyncDirty,
  markSyncSucceeded,
  mergeTrackerStates,
  shouldAutoPullOnResume,
} from "../src/lib/syncEngine";
import {
  buildQuickFoodSuggestions,
  isFavoriteMatch,
  sanitizeFavoriteFoods,
  toggleFavoriteFoodList,
} from "../src/lib/recents";
import {
  cmToDisplayLength,
  cmToFeetInches,
  displayLengthToCm,
  displayWaterToMl,
  displayWeightToKg,
  feetInchesToCm,
  formatWaterCompact,
  getWaterDoubleStepMl,
  getWaterStepMl,
  kgToDisplayWeight,
  mlToDisplayWater,
} from "../src/lib/units";
import { buildSampleDataset } from "../src/lib/sampleData";
import {
  clampDailyWater,
  getWaterSummary,
  sanitizeWaterGoal,
  sanitizeWaterMap,
} from "../src/lib/water";
import {
  buildChartGeometry,
  calculateGoalProjection,
  computeMovingAverage,
  computeObservedDailyWeightRate,
  computeTrendWeight,
  filterWeightEntriesByRange,
  getLatestWeightKg,
  getSortedWeightEntries,
  interpolateMissingWeights,
  sanitizeTargetWeight,
  summarizeWeightEntries,
  validateWeightEntry,
} from "../src/lib/weight";

test("i18n translations match across en and zh-CN and interpolate cleanly", () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  const zhKeys = Object.keys(TRANSLATIONS["zh-CN"]).sort();
  assert.deepEqual(enKeys, zhKeys);

  for (const key of enKeys) {
    const typedKey = key as keyof typeof TRANSLATIONS.en;
    assert.ok(TRANSLATIONS.en[typedKey].trim().length > 0);
    assert.ok(TRANSLATIONS["zh-CN"][typedKey].trim().length > 0);
  }

  assert.equal(detectInitialLanguage(null, ["zh-CN"]), "zh-CN");
  assert.equal(detectInitialLanguage("en", ["zh-CN"]), "en");
  assert.equal(
    translate("zh-CN", "quickAddAddedStatus", { name: "燕麦", calories: 340 }),
    "已添加 燕麦（340 千卡）"
  );
});

test("calorie planner computes BMR, TDEE, goal offsets, and safety floor", () => {
  const maleLoss = calculateCaloriePlan({
    sex: "male",
    age: 28,
    heightCm: 175,
    weightKg: 70,
    activity: "moderate",
    goal: "loseFast",
  });
  assert.equal(maleLoss.errorKey, "");
  assert.equal(maleLoss.bmr, 1659);
  assert.equal(maleLoss.tdee, 2571);
  assert.equal(maleLoss.targetCalories, 2071);

  const femaleFloor = calculateCaloriePlan({
    sex: "female",
    age: 55,
    heightCm: 155,
    weightKg: 48,
    activity: "sedentary",
    goal: "loseFast",
  });
  assert.equal(femaleFloor.targetCalories, 1200);
  assert.equal(femaleFloor.safetyFloorApplied, true);
});

test("weight tracker validates, filters ranges, summarizes, and builds SVG geometry", () => {
  assert.equal(validateWeightEntry("2026-02-30", 68), "errorWeightDateInvalid");
  assert.equal(validateWeightEntry("2026-12-19", 25), "errorWeightRange");
  assert.equal(validateWeightEntry("2026-12-19", 68.4), "");

  const sorted = getSortedWeightEntries({
    "2026-12-19": 68.1,
    "2026-12-15": 68.4,
    "2026-11-01": 70.0,
  });
  const last7 = filterWeightEntriesByRange(sorted, "7d", "2026-12-19");
  assert.deepEqual(
    last7.map((e) => e.date),
    ["2026-12-15", "2026-12-19"]
  );

  const summary = summarizeWeightEntries(last7);
  assert.equal(summary.change, -0.3);
  assert.equal(summary.average, 68.3);

  const flatGeom = buildChartGeometry([
    { date: "2026-12-15", weight: 70.0 },
    { date: "2026-12-19", weight: 70.0 },
  ]);
  assert.ok(flatGeom);
  if (!flatGeom) throw new Error("Expected chart geometry");
  assert.equal(flatGeom.points[0].y, flatGeom.points[1].y);
});

test("calendar computes month layouts, streaks, and per-day goal snapshots", () => {
  assert.equal(shiftMonthKey("2026-01", -1), "2025-12");
  assert.equal(shiftISODate("2026-12-01", -1), "2026-11-30");

  const leapFeb = buildMonthCalendar("2024-02", {}, {}, 2000, "2024-02-15");
  assert.equal(leapFeb.days.length, 29);

  assert.equal(
    calculateLoggingStreak(
      {
        "2026-12-18": [{ id: "1", name: "A", calories: 500, category: "Lunch", createdAt: "" }],
      },
      "2026-12-19"
    ),
    1
  );

  const goalMap = { "2026-12-18": 2200 };
  assert.equal(resolveDayGoal("2026-12-18", goalMap, 1800), 2200);
  assert.equal(resolveDayGoal("2026-12-19", goalMap, 1800), 1800);
});

test("recents and favorites deduplicate and prioritize favorites first", () => {
  let seq = 0;
  let favorites = toggleFavoriteFoodList(
    [],
    { name: "Oatmeal", calories: 340, category: "Breakfast" },
    () => `fav-${++seq}`
  );
  assert.equal(favorites.length, 1);
  assert.equal(isFavoriteMatch(favorites, "  oatmeal ", "Breakfast"), true);

  const entriesByDate = {
    "2026-12-18": [
      { id: "1", name: "Oatmeal", calories: 340, category: "Breakfast" as const, createdAt: "" },
      { id: "2", name: "Salad", calories: 420, category: "Lunch" as const, createdAt: "" },
    ],
    "2026-12-19": [
      { id: "3", name: "Yogurt", calories: 180, category: "Snack" as const, createdAt: "" },
    ],
  };

  const quick = buildQuickFoodSuggestions(entriesByDate, favorites, 10);
  assert.equal(quick.length, 3);
  assert.equal(quick[0].name, "Oatmeal");
  assert.equal(quick[0].isFavorite, true);
  assert.equal(quick[1].name, "Yogurt");
  assert.equal(quick[1].isFavorite, false);

  favorites = toggleFavoriteFoodList(
    favorites,
    { name: "oatmeal", calories: 340, category: "Breakfast" },
    () => `fav-${++seq}`
  );
  assert.equal(favorites.length, 0);

  const sanitized = sanitizeFavoriteFoods([
    { id: "a", name: "Eggs", calories: 160, category: "Breakfast", createdAt: "2026-12-19" },
    { id: "b", name: "eggs", calories: 180, category: "Breakfast", createdAt: "2026-12-19" },
    { id: "c", name: "", calories: 100, category: "Snack", createdAt: "2026-12-19" },
  ]);
  assert.equal(sanitized.length, 1);
});

test("sample dataset populates 21 days in en and zh-CN with favorites and goal snapshots", () => {
  const enSample = buildSampleDataset("2026-12-19", "en");
  assert.equal(enSample.favoriteFoods.length, 3);
  assert.equal(Object.keys(enSample.weightsByDate).length, 17);

  const decCal = buildMonthCalendar(
    "2026-12",
    enSample.entriesByDate,
    enSample.goalByDate,
    enSample.goal,
    "2026-12-19"
  );
  assert.equal(decCal.summary.loggedDays, 17);
  assert.equal(decCal.summary.onTargetDays, 14);
  assert.equal(decCal.summary.streak, 7);

  const zhSample = buildSampleDataset("2026-12-19", "zh-CN");
  assert.ok(/[\u4e00-\u9fff]/.test(zhSample.favoriteFoods[0].name));
});

test("copy yesterday summarizes, clones independently, and detects duplicate batches", () => {
  const entriesByDate = {
    "2026-12-18": [
      { id: "y-1", name: "Oatmeal", calories: 340, category: "Breakfast" as const, createdAt: "old" },
      { id: "y-2", name: "Salmon bowl", calories: 520, category: "Dinner" as const, createdAt: "old" },
    ],
    "2026-12-19": [
      { id: "t-1", name: "Oatmeal", calories: 340, category: "Breakfast" as const, createdAt: "now" },
    ],
  };

  const summary = getPreviousDayMealsSummary(entriesByDate, "2026-12-19");
  assert.equal(summary.sourceDate, "2026-12-18");
  assert.equal(summary.count, 2);
  assert.equal(summary.totalCalories, 860);

  const emptySummary = getPreviousDayMealsSummary(entriesByDate, "2026-12-15");
  assert.equal(emptySummary.count, 0);
  assert.equal(emptySummary.totalCalories, 0);

  let idSeq = 0;
  const copiedSubset = cloneMealEntries(
    summary.entries,
    new Set(["y-2"]),
    () => `copy-${++idSeq}`,
    "2026-12-19T12:00:00.000Z"
  );
  assert.equal(copiedSubset.length, 1);
  assert.equal(copiedSubset[0].id, "copy-1");
  assert.equal(copiedSubset[0].name, "Salmon bowl");
  assert.equal(copiedSubset[0].createdAt, "2026-12-19T12:00:00.000Z");

  assert.equal(hasAllCopiedMeals(summary.entries, entriesByDate["2026-12-19"]), false);
  const fullDay = [...entriesByDate["2026-12-19"], ...copiedSubset];
  assert.equal(hasAllCopiedMeals(summary.entries, fullDay), true);
  assert.equal(buildTargetMealSignatureSet(fullDay).size, 2);
});

test("macros validate optional inputs, sum totals, and compute planner targets", () => {
  const empty = parseMacroInputs("", "  ", "");
  assert.equal(empty.errorKey, "");
  assert.deepEqual(empty.macros, {});

  const invalid = parseMacroInputs("1200", "", "");
  assert.equal(invalid.errorKey, "errorMacroRange");

  const parsed = parseMacroInputs("24.44", "30", "8.5");
  assert.equal(parsed.errorKey, "");
  assert.deepEqual(parsed.macros, { proteinG: 24.4, carbsG: 30, fatG: 8.5 });

  assert.deepEqual(sanitizeOptionalMacros({ proteinG: 20, carbsG: -5, fatG: Number.NaN }), {
    proteinG: 20,
  });

  const totals = sumDayMacros([
    { proteinG: 12.2, carbsG: 30, fatG: 5 },
    { proteinG: 20.3, carbsG: 40.5 },
  ]);
  assert.equal(totals.hasAnyMacros, true);
  assert.equal(totals.proteinG, 32.5);
  assert.equal(totals.carbsG, 70.5);
  assert.equal(totals.fatG, 5);

  const targets = calculateMacroTargets(2000, 70, "loseFast");
  assert.equal(targets.proteinG, 126);
  assert.equal(targets.fatG, 56);
  assert.ok(targets.carbsG > 200);

  const fallback = calculateMacroTargets(2000);
  assert.equal(fallback.proteinG, 125);

  const plan = calculateCaloriePlan({
    sex: "male",
    age: 28,
    heightCm: 175,
    weightKg: 70,
    activity: "moderate",
    goal: "loseFast",
  });
  assert.ok(plan.macroTargets);
});

test("starter food library supports bilingual search and category filtering", () => {
  assert.ok(STARTER_FOOD_LIBRARY.length >= 35);

  const zhHits = searchFoodLibrary("鸡胸肉", "All", "en");
  assert.ok(zhHits.some((item) => item.id === "chicken-breast-grilled"));

  const enHits = searchFoodLibrary("salmon", "Dinner", "zh-CN");
  assert.ok(enHits.some((item) => item.id === "salmon-fillet"));

  const snacks = searchFoodLibrary("", "Snack", "en");
  assert.ok(snacks.length >= 5);
  assert.ok(snacks.every((item) => item.category === "Snack"));
});

test("backup exports JSON/CSV and validates imported JSON safely", () => {
  const sample = buildSampleDataset("2026-12-19", "en");
  sample.entriesByDate["2026-12-19"] = [
    {
      id: "m-csv",
      name: 'Chicken, "roasted"',
      calories: 420,
      category: "Lunch",
      createdAt: "2026-12-19T12:00:00.000Z",
      proteinG: 40,
      carbsG: 12,
      fatG: 18,
    },
  ];

  const json = serializeBackupJson(sample, "2026-12-19T12:30:00.000Z");
  const restored = parseBackupJson(json);
  assert.equal(restored.errorKey, "");
  assert.ok(restored.state);
  assert.equal(restored.state?.isSampleData, false);
  assert.equal(restored.state?.entriesByDate["2026-12-19"][0].proteinG, 40);

  const rawRestored = parseBackupJson(JSON.stringify({ goal: 1800, weightsByDate: { "2026-12-19": 67.5 } }));
  assert.equal(rawRestored.errorKey, "");
  assert.equal(rawRestored.state?.goal, 1800);

  const emptyBackup = parseBackupJson(JSON.stringify({ goal: 2000, entriesByDate: {} }));
  assert.equal(emptyBackup.errorKey, "");
  assert.equal(emptyBackup.state?.clearedByUser, true);

  assert.equal(parseBackupJson("   ").errorKey, "errorBackupEmpty");
  assert.equal(parseBackupJson("{bad json").errorKey, "errorBackupInvalidJson");
  assert.equal(parseBackupJson('{"hello":"world"}').errorKey, "errorBackupInvalidFormat");

  const mealsCsv = serializeMealsCsv(
    { "2026-12-19": sample.entriesByDate["2026-12-19"] },
    { "2026-12-19": 2000 },
    1800
  );
  assert.ok(mealsCsv.includes('"Chicken, ""roasted"""'));
  assert.ok(mealsCsv.includes(",420,40,12,18,2000,"));

  const weightsCsv = serializeWeightsCsv({ "2026-12-19": 68.4, "2026-12-18": 68.5 });
  assert.equal(weightsCsv, "date,weight_kg\n2026-12-18,68.5\n2026-12-19,68.4");
});

test("water tracker sanitizes maps, clamps daily totals, and summarizes cups", () => {
  assert.deepEqual(
    sanitizeWaterMap({
      "2026-12-19": 1250.4,
      "2026-12-18": 0,
      "bad-date": 500,
      "2026-12-17": 15000,
    }),
    { "2026-12-19": 1250, "2026-12-17": 10000 }
  );
  assert.equal(sanitizeWaterGoal(2500), 2500);
  assert.equal(sanitizeWaterGoal(200), 2000);
  assert.equal(clampDailyWater(-100), 0);
  assert.equal(clampDailyWater(12000), 10000);

  const summary = getWaterSummary(1250, 2000);
  assert.equal(summary.cupsCurrent, 5);
  assert.equal(summary.cupsGoal, 8);
  assert.equal(summary.percentRaw, 63);
  assert.equal(summary.remainingMl, 750);
  assert.equal(summary.reached, false);

  const done = getWaterSummary(2250, 2000);
  assert.equal(done.reached, true);
  assert.equal(done.percentBar, 100);
  assert.equal(done.remainingMl, 0);
});

test("weekly insight aligns 7-day average intake with weight trends across goals", () => {
  const sample = buildSampleDataset("2026-12-19", "en");
  const sampleInsight = calculateWeeklyInsight(
    sample.entriesByDate,
    sample.goalByDate,
    sample.goal,
    sample.weightsByDate,
    "2026-12-19",
    "loseFast"
  );
  assert.equal(sampleInsight.loggedMealDays, 7);
  assert.ok(sampleInsight.avgDailyCalories !== null && sampleInsight.avgDailyCalories > 0);
  assert.ok(sampleInsight.weightChangeKg !== null && sampleInsight.weightChangeKg < 0);
  assert.equal(sampleInsight.tone, "positive");
  assert.equal(sampleInsight.messageKey, "insightLossOnTrack");

  const emptyInsight = calculateWeeklyInsight({}, {}, 2000, {}, "2026-12-19", "maintain");
  assert.equal(emptyInsight.tone, "neutral");
  assert.equal(emptyInsight.messageKey, "insightNeedMoreData");

  const overInsight = calculateWeeklyInsight(
    {
      "2026-12-19": [{ id: "1", name: "Feast", calories: 2600, category: "Dinner", createdAt: "" }],
    },
    {},
    2000,
    { "2026-12-15": 70, "2026-12-19": 70.4 },
    "2026-12-19",
    "loseFast"
  );
  assert.equal(overInsight.tone, "warning");
  assert.equal(overInsight.messageKey, "insightLossOverGoal");

  const gainInsight = calculateWeeklyInsight(
    {
      "2026-12-19": [{ id: "1", name: "Bulk", calories: 2800, category: "Dinner", createdAt: "" }],
    },
    {},
    2700,
    { "2026-12-15": 70, "2026-12-19": 70.5 },
    "2026-12-19",
    "gainMild"
  );
  assert.equal(gainInsight.tone, "positive");
  assert.equal(gainInsight.messageKey, "insightGainOnTrack");
});

test("exercise tracker estimates kcal, validates inputs, and sanitizes maps", () => {
  assert.equal(estimateExerciseCalories(7.5, 30, 70), 263);
  assert.equal(validateExerciseInput("", 30, 200), "errorExerciseNameRequired");
  assert.equal(validateExerciseInput("Run", 0, 200), "errorExerciseMinutesRange");
  assert.equal(validateExerciseInput("Run", 30, 5000), "errorExerciseCaloriesRange");

  const sanitized = sanitizeExerciseByDate({
    "2026-12-19": [
      { id: "e1", name: "Walk", minutes: 30, caloriesBurned: 130, createdAt: "t1" },
      { id: "e2", name: "", minutes: 20, caloriesBurned: 100, createdAt: "t2" },
    ],
    "bad-date": [{ id: "e3", name: "Run", minutes: 30, caloriesBurned: 250, createdAt: "t3" }],
  });
  assert.equal(sanitized["2026-12-19"].length, 1);
  assert.equal(sumDayExerciseCalories(sanitized["2026-12-19"]), 130);
});

test("meal combos summarize nutrition, sanitize items, and clone independently", () => {
  let seq = 0;
  const combo = buildComboFromEntries(
    "My Breakfast",
    [
      {
        id: "m1",
        name: "Oats",
        calories: 260,
        category: "Breakfast",
        createdAt: "old",
        proteinG: 10,
        carbsG: 40,
        fatG: 6,
      },
      {
        id: "m2",
        name: "Eggs",
        calories: 155,
        category: "Breakfast",
        createdAt: "old",
        proteinG: 13,
      },
    ],
    () => `c-${++seq}`
  );
  assert.ok(combo);
  if (!combo) throw new Error("Expected combo");

  const summary = summarizeComboNutrition(combo);
  assert.equal(summary.itemCount, 2);
  assert.equal(summary.totalCalories, 415);
  assert.equal(summary.proteinG, 23);

  const sanitized = sanitizeSavedMeals([combo, { id: "bad", name: "Empty", items: [] }]);
  assert.equal(sanitized.length, 1);

  const cloned = cloneComboToMealEntries(combo, () => `meal-${++seq}`, "2026-12-19T08:00:00Z");
  assert.equal(cloned.length, 2);
  assert.equal(cloned[0].id, "meal-2");
  assert.equal(cloned[0].createdAt, "2026-12-19T08:00:00Z");
});

test("food library portion scaling multiplies calories and macros cleanly", () => {
  const rice = STARTER_FOOD_LIBRARY.find((item) => item.id === "white-rice-bowl");
  assert.ok(rice);
  if (!rice) throw new Error("Expected rice entry");

  const half = scaleStarterFood(rice, 0.5, "en");
  assert.equal(half.name, "Steamed white rice ×0.5");
  assert.equal(half.calories, 87);
  assert.equal(half.proteinG, 2);
  assert.equal(half.carbsG, 19.4);
  assert.equal(half.fatG, 0.3);

  const single = scaleStarterFood(rice, 1, "zh-CN");
  assert.equal(single.name, "白米饭（蒸）");
  assert.equal(single.calories, 174);
});

test("weight moving average, goal projection, and target line geometry work cleanly", () => {
  assert.equal(sanitizeTargetWeight(65.04), 65);
  assert.equal(sanitizeTargetWeight(10), null);

  const series = [
    { date: "2026-12-13", weight: 70.0 },
    { date: "2026-12-15", weight: 69.6 },
    { date: "2026-12-19", weight: 68.4 },
  ];
  const avg = computeMovingAverage(series, 7);
  assert.equal(avg.length, 3);
  assert.equal(avg[0].weight, 70.0);
  assert.equal(avg[2].weight, 69.3);

  const onTrack = calculateGoalProjection(68.4, 65.0, "loseFast", "2026-12-19");
  assert.equal(onTrack.status, "onTrack");
  assert.equal(onTrack.remainingKg, -3.4);
  assert.equal(onTrack.estimatedDays, 52);
  assert.ok(onTrack.projectedDate);

  assert.equal(calculateGoalProjection(65.0, 65.0, "loseFast", "2026-12-19").status, "reached");
  assert.equal(
    calculateGoalProjection(68.4, 65.0, "gainMild", "2026-12-19").status,
    "wrongDirection"
  );
  assert.equal(calculateGoalProjection(68.4, 65.0, "maintain", "2026-12-19").status, "maintain");

  const geom = buildChartGeometry(series, 360, 200, {
    movingAverage: avg,
    targetWeightKg: 65.0,
  });
  assert.ok(geom);
  if (!geom) throw new Error("Expected chart geometry");
  assert.ok(geom.trendLinePath.startsWith("M "));
  assert.ok(typeof geom.targetY === "number");
});

test("linear weight interpolation and EMA trend weight fill skipped days cleanly", () => {
  const sparse = [
    { date: "2026-12-10", weight: 70.0 },
    { date: "2026-12-12", weight: 69.0 },
  ];
  const interpolated = interpolateMissingWeights(sparse);
  assert.deepEqual(interpolated, [
    { date: "2026-12-10", weight: 70.0 },
    { date: "2026-12-11", weight: 69.5 },
    { date: "2026-12-12", weight: 69.0 },
  ]);

  const trend = computeTrendWeight(sparse);
  assert.equal(trend.length, 2);
  assert.equal(trend[0].weight, 70.0);
  assert.ok(trend[1].weight < 70.0 && trend[1].weight > 69.0);
});

test("adaptive TDEE blends intake vs trend weight and handles insufficient history", () => {
  const insufficient = estimateAdaptiveTdee({
    entriesByDate: {},
    weightsByDate: {},
    referenceDate: "2026-12-19",
    staticTdee: 2500,
    goalType: "loseFast",
  });
  assert.equal(insufficient.status, "insufficient");

  const sample = buildSampleDataset("2026-12-19", "en");
  const ready = estimateAdaptiveTdee({
    entriesByDate: sample.entriesByDate,
    weightsByDate: sample.weightsByDate,
    referenceDate: "2026-12-19",
    staticTdee: 2546,
    goalType: "loseFast",
    sex: "male",
  });
  assert.equal(ready.status, "ready");
  assert.equal(ready.confidence, "high");
  assert.ok(ready.adaptiveTdee !== null && ready.adaptiveTdee >= 1500);
  assert.ok(ready.trendWeightDeltaKg !== null && ready.trendWeightDeltaKg < 0);
  assert.ok(ready.suggestedGoalKcal !== null && ready.suggestedGoalKcal >= 1500);
});

test("intermittent fasting tracks elapsed, remaining, and completion cleanly", () => {
  const clean = sanitizeFastingState({
    protocol: "bad-proto",
    startedAt: "not-a-date",
    completedCount: -2,
  });
  assert.equal(clean.protocol, "16:8");
  assert.equal(clean.startedAt, null);
  assert.equal(clean.completedCount, 0);

  const startMs = Date.parse("2026-12-19T00:00:00.000Z");
  const half = calculateFastingProgress(
    { protocol: "16:8", startedAt: "2026-12-19T00:00:00.000Z", completedCount: 1 },
    startMs + 8 * 3600 * 1000
  );
  assert.equal(half.isActive, true);
  assert.equal(half.percentRaw, 50);
  assert.equal(half.reached, false);
  assert.equal(formatDurationHM(half.elapsedMs), "8h 00m");

  const done = calculateFastingProgress(
    { protocol: "14:10", startedAt: "2026-12-19T00:00:00.000Z", completedCount: 1 },
    startMs + 15 * 3600 * 1000
  );
  assert.equal(done.reached, true);
  assert.equal(done.percentBar, 100);
});

test("weekly insight calorie bank subtracts exercise from net intake", () => {
  const insight = calculateWeeklyInsight(
    {
      "2026-12-19": [{ id: "1", name: "Meal", calories: 2200, category: "Dinner", createdAt: "" }],
    },
    {},
    2000,
    {},
    "2026-12-19",
    "maintain",
    {
      "2026-12-19": [{ id: "e1", name: "Run", minutes: 30, caloriesBurned: 300, createdAt: "" }],
    }
  );
  assert.equal(insight.weeklyBudgetKcal, 2000);
  assert.equal(insight.weeklyNetKcal, 1900);
  assert.equal(insight.weeklyBalanceKcal, 100);
  assert.equal(insight.onTargetDays, 1);
});

test("cloud sync row mapping round-trips all 12 normalized tables and fiber/sodium cleanly", () => {
  const sample = buildSampleDataset("2026-12-19", "en");
  sample.fastingState.startedAt = "2026-12-19T06:00:00.000Z";
  sample.fastingState.completedCount = 5;
  sample.customFoods = [
    {
      id: "cf-sync-1",
      name: "Chicken Rice Bento",
      servingLabel: "1 box",
      defaultServingG: 320,
      category: "Lunch",
      per100g: { calories: 145, proteinG: 14, carbsG: 18, fatG: 2.5 },
      isRecipe: true,
      servings: 2,
      ingredients: [
        { foodId: "white-rice-bowl", name: "Steamed white rice", grams: 150, calories: 174, proteinG: 3.9, carbsG: 38.8, fatG: 0.5 },
      ],
      createdAt: "2026-12-19T12:00:00.000Z",
    },
  ];
  sample.entriesByDate["2026-12-19"][0].fiberG = 6.2;
  sample.entriesByDate["2026-12-19"][0].sodiumMg = 120;

  const bundle = trackerStateToRows("user-abc", sample, "zh-CN");
  assert.ok(bundle.settings);
  assert.equal(bundle.settings?.language, "zh-CN");
  assert.equal(bundle.combos.length, 2);
  assert.equal(bundle.comboItems.length, 6);
  assert.equal(bundle.customFoods.length, 1);
  assert.equal(bundle.measurements.length, 4);
  assert.equal(bundle.dayMacroModes.length, 1);
  assert.ok(bundle.meals.length > 0);
  assert.ok(bundle.exercises.length > 0);
  assert.ok(bundle.waterLogs.length > 0);

  const restored = rowsToTrackerState(bundle);
  assert.equal(restored.hasCloudData, true);
  assert.equal(restored.language, "zh-CN");
  assert.equal(restored.state.goal, sample.goal);
  assert.equal(restored.state.targetWeightKg, 65.0);
  assert.equal(restored.state.fastingState.completedCount, 5);
  assert.equal(restored.state.savedMeals.length, 2);
  assert.equal(restored.state.savedMeals[0].items.length, 3);
  assert.equal(restored.state.customFoods.length, 1);
  assert.equal(restored.state.customFoods[0].ingredients?.length, 1);
  assert.equal(Object.keys(restored.state.measurementsByDate).length, 4);
  assert.equal(restored.state.dayModeByDate["2026-12-18"], "training");
  assert.equal(
    restored.state.entriesByDate["2026-12-19"].length,
    sample.entriesByDate["2026-12-19"].length
  );
  assert.equal(restored.state.entriesByDate["2026-12-19"][0].fiberG, 6.2);
  assert.equal(restored.state.entriesByDate["2026-12-19"][0].sodiumMg, 120);
  assert.equal(restored.state.waterMlByDate["2026-12-19"], 1250);
  assert.equal(restored.state.exerciseByDate["2026-12-19"][0].caloriesBurned, 130);
});

test("app update helpers compare semver, validate payloads, and handle fetch responses", async () => {
  assert.deepEqual(parseSemver("v1.2.3"), [1, 2, 3]);
  assert.deepEqual(parseSemver("2.4"), [2, 4, 0]);
  assert.equal(parseSemver("not-a-version"), null);
  assert.equal(compareSemver("1.0.0", "1.0.1"), -1);
  assert.equal(compareSemver("1.2.0", "v1.2"), 0);
  assert.equal(compareSemver("2.0.0", "1.9.9"), 1);
  assert.equal(isVersionNewer("1.1.0", "1.0.9"), true);
  assert.equal(isVersionNewer("1.0.0", "1.0.0"), false);
  assert.equal(isSafeHttpUrl("https://github.com/0ZAWSZE0/calorie-tracker"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);

  const gh = validateRemoteVersionPayload({
    tag_name: "v1.3.0",
    html_url: "https://github.com/0ZAWSZE0/calorie-tracker/releases/tag/v1.3.0",
    body: "Bug fixes",
    published_at: "2026-12-19T00:00:00Z",
  });
  assert.ok(gh);
  assert.equal(gh.source, "github");
  assert.equal(gh.version, "1.3.0");

  const manifest = validateRemoteVersionPayload({
    version: "2.0.0",
    url: "javascript:alert(1)",
    notes: "Major release",
  });
  assert.ok(manifest);
  assert.equal(manifest.source, "manifest");
  assert.equal(manifest.url, DEFAULT_RELEASES_PAGE_URL);
  assert.equal(validateRemoteVersionPayload({ foo: "bar" }), null);

  const newer = await checkRemoteVersion({
    currentVersion: "1.0.0",
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          tag_name: "v1.2.0",
          html_url: "https://github.com/0ZAWSZE0/calorie-tracker/releases/tag/v1.2.0",
          body: "New features",
        }),
        { status: 200 }
      ),
  });
  assert.equal(newer.status, "releaseAvailable");
  if (newer.status === "releaseAvailable") {
    assert.equal(newer.latestVersion, "1.2.0");
    assert.equal(newer.severity, "minor");
  }
  assert.equal(shouldPromptForUpdate(newer), false);

  const major = await checkRemoteVersion({
    currentVersion: "1.0.0",
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          tag_name: "v2.0.0",
          html_url: "https://github.com/0ZAWSZE0/calorie-tracker/releases/tag/v2.0.0",
          body: "Major redesign",
        }),
        { status: 200 }
      ),
  });
  assert.equal(major.status, "releaseAvailable");
  if (major.status === "releaseAvailable") {
    assert.equal(major.severity, "major");
  }
  assert.equal(shouldPromptForUpdate(major), true);

  assert.equal(classifyVersionUpdate("1.0.0", "2.0.0"), "major");
  assert.equal(classifyVersionUpdate("1.0.0", "1.3.0"), "minor");
  assert.equal(classifyVersionUpdate("1.0.0", "1.0.5"), "patch");
  assert.equal(classifyVersionUpdate("1.2.0", "1.2.0"), "none");
  assert.equal(classifyVersionUpdate("2.0.0", "1.9.9"), "none");
  assert.equal(shouldPromptForUpdate({ status: "otaAvailable", currentVersion: "1.0.0" }), false);
  assert.equal(shouldRunAutoCheck(null, 1000), true);
  assert.equal(shouldRunAutoCheck(1000, 1000 + AUTO_UPDATE_CHECK_COOLDOWN_MS - 1), false);
  assert.equal(shouldRunAutoCheck(1000, 1000 + AUTO_UPDATE_CHECK_COOLDOWN_MS), true);

  const same = await checkRemoteVersion({
    currentVersion: "1.2.0",
    fetchImpl: async () =>
      new Response(JSON.stringify({ version: "1.2.0", url: "https://example.com" }), {
        status: 200,
      }),
  });
  assert.equal(same.status, "upToDate");

  const noRelease = await checkRemoteVersion({
    currentVersion: "1.0.0",
    fetchImpl: async () => new Response("Not Found", { status: 404 }),
  });
  assert.equal(noRelease.status, "noRelease");

  const httpErr = await checkRemoteVersion({
    currentVersion: "1.0.0",
    fetchImpl: async () => new Response("Error", { status: 500 }),
  });
  assert.equal(httpErr.status, "error");
});

test("date helpers reject and clamp future ISO dates at today", () => {
  assert.equal(isFutureISODate("2026-12-21", "2026-12-20"), true);
  assert.equal(isFutureISODate("2026-12-20", "2026-12-20"), false);
  assert.equal(isFutureISODate("2026-12-19", "2026-12-20"), false);
  assert.equal(clampDateToToday("2026-12-25", "2026-12-20"), "2026-12-20");
  assert.equal(clampDateToToday("2026-12-20", "2026-12-20"), "2026-12-20");
  assert.equal(clampDateToToday("2026-12-15", "2026-12-20"), "2026-12-15");
});

test("protein density, nutrition label check, and ±10% calendar adherence work cleanly", () => {
  assert.equal(calculateProteinDensity(26.7, 142), 18.8);
  assert.equal(calculateProteinDensity(undefined, 200), null);
  assert.equal(calculateProteinDensity(10, 0), null);
  assert.equal(classifyProteinDensity(12), "high");
  assert.equal(classifyProteinDensity(6.5), "good");
  assert.equal(classifyProteinDensity(2), "low");

  const balanced = analyzeNutritionLabel(300, { proteinG: 25, carbsG: 30, fatG: 9 });
  assert.equal(balanced.macroCalories, 301);
  assert.equal(balanced.isMismatch, false);
  assert.equal(balanced.proteinRating, "good");

  const mismatch = analyzeNutritionLabel(200, { proteinG: 30, carbsG: 40, fatG: 15 });
  assert.equal(mismatch.macroCalories, 415);
  assert.equal(mismatch.isMismatch, true);
  assert.equal(mismatch.proteinRating, "high");

  assert.equal(isWithinToleranceBand(1950, 2000), true);
  assert.equal(isWithinToleranceBand(2180, 2000), true);
  assert.equal(isWithinToleranceBand(2250, 2000), false);
  assert.equal(isWithinToleranceBand(1700, 2000), false);

  const cal = buildMonthCalendar(
    "2026-12",
    {
      "2026-12-19": [{ id: "1", name: "A", calories: 2050, category: "Lunch", createdAt: "" }],
      "2026-12-20": [{ id: "2", name: "B", calories: 2400, category: "Dinner", createdAt: "" }],
    },
    {},
    2000,
    "2026-12-20"
  );
  assert.equal(cal.summary.withinBandDays, 1);
  assert.equal(cal.summary.withinBandRate, 50);
});

test("Chinese food database has valid unique entries, sources, pinyin search, and gram scaling", () => {
  assert.ok(STARTER_FOOD_LIBRARY.length >= 150, `Expected 150+ foods, got ${STARTER_FOOD_LIBRARY.length}`);

  const ids = new Set<string>();
  const validSources = new Set(["CFCT-6", "USDA", "EST-DISH"]);
  const validStates = new Set(["raw", "cooked", "dish", "drink", "ready"]);
  const validGroups = new Set(FOOD_GROUPS);

  for (const item of STARTER_FOOD_LIBRARY) {
    assert.ok(!ids.has(item.id), `Duplicate id: ${item.id}`);
    ids.add(item.id);
    assert.ok(item.name.en.trim().length > 0 && item.name["zh-CN"].trim().length > 0);
    assert.ok(item.serving.en.trim().length > 0 && item.serving["zh-CN"].trim().length > 0);
    assert.ok(validSources.has(item.source), `Invalid source on ${item.id}: ${item.source}`);
    assert.ok(validStates.has(item.state), `Invalid state on ${item.id}: ${item.state}`);
    assert.ok(validGroups.has(item.group), `Invalid group on ${item.id}: ${item.group}`);
    assert.ok(item.defaultServingG > 0, `Invalid defaultServingG on ${item.id}`);
    const p = item.per100g;
    assert.ok(p.calories > 0 && p.proteinG >= 0 && p.carbsG >= 0 && p.fatG >= 0);

    // Macro energy sanity check: allow generous ±25% (or ±25 kcal) for fiber/alcohol/ash/water.
    const macroKcal = p.proteinG * 4 + p.carbsG * 4 + p.fatG * 9;
    const diff = Math.abs(macroKcal - p.calories);
    assert.ok(
      diff <= Math.max(25, p.calories * 0.25),
      `Macro mismatch on ${item.id}: stated ${p.calories} vs macro ${macroKcal.toFixed(1)}`
    );
  }

  // Pinyin & group filtering checks
  const pinyinHits = searchFoodLibrary("mifan", "All", "zh-CN");
  assert.ok(pinyinHits.some((item) => item.id === "white-rice-bowl"));
  const dishHits = searchFoodLibrary("", "All", "en", "dishes");
  assert.ok(dishHits.length >= 25);
  assert.ok(dishHits.every((item) => item.group === "dishes"));

  // Exact gram scaling check (200 g cooked white rice = 232 kcal)
  const rice = STARTER_FOOD_LIBRARY.find((item) => item.id === "white-rice-bowl");
  assert.ok(rice);
  const scaled200 = scaleFoodByGrams(rice, 200, "zh-CN");
  assert.equal(scaled200.calories, 232);
  assert.equal(scaled200.grams, 200);
  assert.ok(scaled200.name.includes("200g"));
});

test("zero-shame minor overage and training/rest macro cycling work cleanly", () => {
  assert.equal(isMinorOverage(2000, 2000), false);
  assert.equal(isMinorOverage(2080, 2000), true);
  assert.equal(isMinorOverage(2200, 2000), true);
  assert.equal(isMinorOverage(2201, 2000), false);
  assert.equal(isMinorOverage(1800, 0), false);

  const base = calculateMacroTargets(2000, 70, "loseMild");
  assert.deepEqual(applyMacroCycling(base, "rest"), base);
  const training = applyMacroCycling(base, "training");
  assert.equal(training.proteinG, base.proteinG);
  assert.ok(training.carbsG > base.carbsG);
  assert.ok(training.fatG < base.fatG);
  const baseKcal = base.proteinG * 4 + base.carbsG * 4 + base.fatG * 9;
  const trainingKcal = training.proteinG * 4 + training.carbsG * 4 + training.fatG * 9;
  assert.ok(Math.abs(trainingKcal - baseKcal) <= 10);
});

test("GI metadata follows WS/T 652-2019 thresholds", () => {
  assert.equal(classifyGi(36), "low");
  assert.equal(classifyGi(55), "low");
  assert.equal(classifyGi(56), "medium");
  assert.equal(classifyGi(70), "medium");
  assert.equal(classifyGi(71), "high");
  assert.deepEqual(getFoodGiInfo("white-rice-bowl"), { gi: 83, level: "high" });
  assert.deepEqual(getFoodGiInfo("apple-medium"), { gi: 36, level: "low" });
  assert.equal(getFoodGiInfo("chicken-breast-raw"), null);
});

test("offline Quick Parse resolves gram, count, pinyin, and custom food text", () => {
  const riceHits = parseQuickMealText("200g 米饭", "zh-CN");
  assert.ok(riceHits.length > 0);
  const rice = riceHits.find((h) => h.item.id === "white-rice-bowl");
  assert.ok(rice);
  assert.equal(rice.grams, 200);
  assert.equal(rice.calories, 232);

  const pinyinHits = parseQuickMealText("mifan 180g", "zh-CN");
  assert.ok(pinyinHits.some((h) => h.item.id === "white-rice-bowl" && h.grams === 180));

  const eggHits = parseQuickMealText("2 鸡蛋", "zh-CN");
  assert.ok(eggHits.length > 0);
  assert.equal(eggHits[0].item.id, "boiled-egg-2");
  assert.ok(eggHits[0].calories >= 120);

  const customItem = customFoodToStarterItem({
    id: "custom-bento",
    name: "Homemade Bento",
    servingLabel: "1 box",
    defaultServingG: 300,
    category: "Lunch",
    per100g: { calories: 150, proteinG: 12, carbsG: 18, fatG: 3 },
    isRecipe: true,
    servings: 2,
    createdAt: "2026-12-20T00:00:00.000Z",
  });
  const customHits = parseQuickMealText("300g bento", "en", [customItem]);
  assert.equal(customHits[0]?.item.id, "custom-bento");
  assert.equal(customHits[0]?.calories, 450);
  assert.deepEqual(parseQuickMealText("   ", "en"), []);
});

test("custom foods, recipe builder math, body measurements, and backup round-trip", () => {
  const sanitizedFoods = sanitizeCustomFoods([
    {
      id: "cf-1",
      name: "Oat Shake",
      servingLabel: "1 cup",
      defaultServingG: 250,
      category: "Breakfast",
      per100g: { calories: 90, proteinG: 6, carbsG: 12, fatG: 2 },
      isRecipe: false,
      createdAt: "2026-12-20T00:00:00.000Z",
    },
    { id: "cf-1", name: "Duplicate", servingLabel: "1", defaultServingG: 100, category: "Lunch", per100g: { calories: 100, proteinG: 0, carbsG: 0, fatG: 0 } },
    { id: "bad", name: "", per100g: { calories: 100 } },
  ]);
  assert.equal(sanitizedFoods.length, 1);

  const recipe = calculateRecipeSummary(
    [
      { foodId: "a", name: "Rice", grams: 200, calories: 232, proteinG: 5.2, carbsG: 51.8, fatG: 0.6 },
      { foodId: "b", name: "Chicken", grams: 200, calories: 266, proteinG: 49.2, carbsG: 0, fatG: 5.0 },
    ],
    2
  );
  assert.equal(recipe.totalGrams, 400);
  assert.equal(recipe.servingGrams, 200);
  assert.equal(recipe.perServingCalories, 249);
  assert.equal(recipe.perServingProteinG, 27.2);
  assert.equal(recipe.per100g.calories, 125);

  const measurements = sanitizeMeasurementsMap({
    "2026-12-01": { waistCm: 82.04, bodyFatPct: 20.4, armCm: 999 },
    "2026-12-20": { waistCm: 80.0, bodyFatPct: 19.0 },
    "bad-date": { waistCm: 75 },
  });
  assert.equal(Object.keys(measurements).length, 2);
  assert.equal(measurements["2026-12-01"].armCm, undefined);
  const summary = summarizeMeasurements(measurements);
  const waist = summary.find((r) => r.key === "waistCm");
  assert.equal(waist?.latest, 80);
  assert.equal(waist?.deltaFromFirst, -2);

  const sample = buildSampleDataset("2026-12-20", "en");
  sample.customFoods = sanitizedFoods;
  const restored = parseBackupJson(serializeBackupJson(sample, "2026-12-20T12:00:00.000Z"));
  assert.equal(restored.errorKey, "");
  assert.equal(restored.state?.customFoods.length, 1);
  assert.ok(Object.keys(restored.state?.measurementsByDate ?? {}).length >= 3);
  assert.ok(Object.values(restored.state?.dayModeByDate ?? {}).includes("training"));
});

test("optional fiber and sodium validate, sum, and export to CSV cleanly", () => {
  const valid = parseMacroInputs("20", "30", "10", "6.5", "420");
  assert.equal(valid.errorKey, "");
  assert.equal(valid.macros.fiberG, 6.5);
  assert.equal(valid.macros.sodiumMg, 420);

  assert.equal(parseMacroInputs("", "", "", "250", "").errorKey, "errorFiberRange");
  assert.equal(parseMacroInputs("", "", "", "", "25000").errorKey, "errorSodiumRange");
  assert.equal(hasMacroValues({ fiberG: 5 }), false);

  const totals = sumDayMacros([
    { proteinG: 12, carbsG: 40, fatG: 6, fiberG: 6.2, sodiumMg: 120 },
    { fiberG: 4.3, sodiumMg: 840.4 },
  ]);
  assert.equal(totals.hasAnyMacros, true);
  assert.equal(totals.hasAnyMicros, true);
  assert.equal(totals.fiberG, 10.5);
  assert.equal(totals.sodiumMg, 960);

  const csv = serializeMealsCsv(
    {
      "2026-12-20": [
        {
          id: "m-micro",
          name: "Oats",
          calories: 340,
          category: "Breakfast",
          createdAt: "2026-12-20T08:00:00.000Z",
          proteinG: 12,
          carbsG: 58,
          fatG: 7,
          fiberG: 6.2,
          sodiumMg: 120,
        },
      ],
    },
    {},
    2000
  );
  assert.ok(csv.startsWith("date,category,name,calories_kcal,protein_g,carbs_g,fat_g,daily_goal_kcal,created_at,fiber_g,sodium_mg"));
  assert.ok(csv.endsWith(",6.2,120"));
});

test("SQLite schema covers all 12 tables and syncEngine merges 3-way conflicts cleanly", () => {
  for (const tbl of [
    "kv_meta",
    "daily_goals",
    "meals",
    "weights",
    "exercises",
    "water_logs",
    "favorite_foods",
    "saved_combos",
    "saved_combo_items",
    "custom_foods",
    "body_measurements",
    "day_macro_modes",
  ]) {
    assert.ok(SQLITE_SCHEMA_SQL.includes(`create table if not exists ${tbl}`), `Missing table ${tbl}`);
  }

  const base = buildSampleDataset("2026-12-20", "en");
  const local = structuredClone(base);
  const remote = structuredClone(base);

  // Non-conflicting additions on both devices
  local.entriesByDate["2026-12-20"].push({
    id: "local-new",
    name: "Local Apple",
    calories: 95,
    category: "Snack",
    createdAt: "2026-12-20T10:00:00.000Z",
  });
  remote.entriesByDate["2026-12-20"].push({
    id: "remote-new",
    name: "Remote Tea",
    calories: 40,
    category: "Snack",
    createdAt: "2026-12-20T10:05:00.000Z",
  });

  // Honor remote deletion (unchanged locally) & local deletion (unchanged remotely)
  delete remote.waterMlByDate["2026-12-19"];
  delete local.weightsByDate["2026-12-18"];

  // Concurrent conflict on goal & weight (remote newer wins)
  local.goal = 1900;
  remote.goal = 2150;
  local.weightsByDate["2026-12-20"] = 68.1;
  remote.weightsByDate["2026-12-20"] = 67.9;

  // Edit vs delete conflict on meal (local edited offline, remote deleted -> keep local edit)
  const targetMeal = local.entriesByDate["2026-12-20"][0];
  targetMeal.calories = 399;
  remote.entriesByDate["2026-12-20"] = remote.entriesByDate["2026-12-20"].filter(
    (m) => m.id !== targetMeal.id
  );

  const remoteNewer = mergeTrackerStates({
    base,
    local,
    remote,
    localLanguage: "en",
    remoteLanguage: "en",
    lastLocalEditAt: "2026-12-20T10:00:00.000Z",
    lastRemoteUpdatedAt: "2026-12-20T10:10:00.000Z",
    localDirty: true,
  });

  assert.equal(remoteNewer.merged.goal, 2150);
  assert.equal(remoteNewer.merged.weightsByDate["2026-12-20"], 67.9);
  assert.equal(remoteNewer.merged.waterMlByDate["2026-12-19"], undefined);
  assert.equal(remoteNewer.merged.weightsByDate["2026-12-18"], undefined);
  assert.ok(remoteNewer.merged.entriesByDate["2026-12-20"].some((m) => m.id === "local-new"));
  assert.ok(remoteNewer.merged.entriesByDate["2026-12-20"].some((m) => m.id === "remote-new"));
  assert.equal(
    remoteNewer.merged.entriesByDate["2026-12-20"].find((m) => m.id === targetMeal.id)?.calories,
    399
  );
  assert.equal(remoteNewer.conflictCount, 3);
  assert.equal(remoteNewer.shouldPush, true);
  assert.equal(remoteNewer.shouldApplyLocal, true);

  // SyncMeta helpers
  const cleanMeta = sanitizeSyncMeta({ localRevision: 2, dirty: true });
  assert.equal(cleanMeta.localRevision, 2);
  const dirtyMeta = markSyncDirty(createDefaultSyncMeta(), "2026-12-20T12:00:00.000Z");
  assert.equal(dirtyMeta.localRevision, 1);
  assert.equal(dirtyMeta.dirty, true);
  const syncedMeta = markSyncSucceeded(dirtyMeta, 1, remoteNewer.merged, "2026-12-20T12:01:00.000Z");
  assert.equal(syncedMeta.dirty, false);
  assert.ok(syncedMeta.baseSnapshotJson);
  assert.equal(shouldAutoPullOnResume(null, 1000), true);
  assert.equal(shouldAutoPullOnResume("2026-12-20T12:00:00.000Z", Date.parse("2026-12-20T12:00:30.000Z")), false);
  assert.equal(shouldAutoPullOnResume("2026-12-20T12:00:00.000Z", Date.parse("2026-12-20T12:02:00.000Z")), true);
});

test("production startup never seeds sample data and strips legacy sample records", async () => {
  const origRead = localStore.readRawState;
  const origWrite = localStore.writeState;
  let savedState: unknown = null;

  try {
    // Empty storage without devSampleLoader -> clean empty state
    localStore.readRawState = async () => null;
    localStore.writeState = async (s) => {
      savedState = s;
    };
    const emptyProd = await loadTrackerState("en");
    assert.equal(emptyProd.isSampleData, false);
    assert.equal(Object.keys(emptyProd.entriesByDate).length, 0);
    assert.equal(Object.keys(emptyProd.weightsByDate).length, 0);
    assert.equal(emptyProd.profile, null);
    assert.equal(savedState, null);

    // Existing legacy sample data without devSampleLoader -> automatically cleared
    localStore.readRawState = async () => buildSampleDataset("2026-12-20", "en");
    const strippedProd = await loadTrackerState("en");
    assert.equal(strippedProd.isSampleData, false);
    assert.equal(Object.keys(strippedProd.entriesByDate).length, 0);
    assert.ok(savedState !== null);

    // Real user data (isSampleData: false) -> preserved completely
    const realData = buildSampleDataset("2026-12-20", "en");
    realData.isSampleData = false;
    localStore.readRawState = async () => realData;
    const preserved = await loadTrackerState("en");
    assert.equal(preserved.isSampleData, false);
    assert.ok(Object.keys(preserved.entriesByDate).length > 0);
  } finally {
    localStore.readRawState = origRead;
    localStore.writeState = origWrite;
  }

  // Ensure app files never statically import sampleData at top level
  for (const rel of ["src/lib/storage.ts", "src/context/TrackerContext.tsx"]) {
    const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
    assert.equal(
      /^\s*import\s+.*sampleData/m.test(content),
      false,
      `${rel} must not statically import sampleData`
    );
  }
});

test("onboarding helpers suggest water, validate direction hints, infer upgrade completion, and commit atomically", () => {
  assert.equal(defaultGoalForDirection("lose"), "loseFast");
  assert.equal(defaultGoalForDirection("maintain"), "maintain");
  assert.equal(defaultGoalForDirection("gain"), "gainMild");
  assert.equal(directionForGoal("loseMild"), "lose");
  assert.equal(directionForGoal("gainFast"), "gain");
  assert.equal(directionForGoal("maintain"), "maintain");

  // ~30 ml/kg rounded to 250 ml steps, clamped [1500, 3500]
  assert.equal(suggestWaterGoalMl(40), 1500);
  assert.equal(suggestWaterGoalMl(68), 2000);
  assert.equal(suggestWaterGoalMl(75), 2250);
  assert.equal(suggestWaterGoalMl(140), 3500);
  assert.equal(suggestWaterGoalMl(Number.NaN), 2000);

  // Target weight direction hints (non-blocking UX)
  assert.equal(checkTargetWeightDirection("lose", 70, 62), "ok");
  assert.equal(checkTargetWeightDirection("lose", 70, 75), "shouldGain");
  assert.equal(checkTargetWeightDirection("lose", 70, 70), "equal");
  assert.equal(checkTargetWeightDirection("gain", 60, 68), "ok");
  assert.equal(checkTargetWeightDirection("gain", 60, 55), "shouldLose");
  assert.equal(checkTargetWeightDirection("maintain", 65, 50), "ok");
  assert.equal(checkTargetWeightDirection("lose", 70, null), "ok");

  // Upgrade safety inference
  const emptyFresh = createEmptyTrackerState(false);
  assert.equal(emptyFresh.hasCompletedOnboarding, false);
  assert.equal(shouldInferOnboardingComplete(emptyFresh), false);

  const sample = buildSampleDataset("2026-12-25", "en");
  assert.equal(shouldInferOnboardingComplete(sample), false);

  const { hasCompletedOnboarding: _omitted, ...legacyBase } = emptyFresh;
  void _omitted;
  const existingReal = { ...legacyBase, weightsByDate: { "2026-12-24": 68.5 } };
  assert.equal(shouldInferOnboardingComplete({ ...emptyFresh, weightsByDate: { "2026-12-24": 68.5 } }), true);
  assert.equal(sanitizeTrackerState(existingReal).hasCompletedOnboarding, true);

  const explicitFlagOff = {
    ...emptyFresh,
    weightsByDate: { "2026-12-24": 68.5 },
    hasCompletedOnboarding: false,
  };
  assert.equal(sanitizeTrackerState(explicitFlagOff).hasCompletedOnboarding, false);

  // Atomic commit state
  const committed = buildOnboardingCommitState(emptyFresh, {
    profile: {
      sex: "female",
      age: 28,
      heightCm: 165,
      weightKg: 62.4,
      activity: "moderate",
      goal: "loseFast",
    },
    targetWeightKg: 56.0,
    waterGoalMl: 1750,
    todayISO: "2026-12-25",
    startAsTrainingDay: true,
  });
  assert.equal(committed.hasCompletedOnboarding, true);
  assert.equal(committed.isSampleData, false);
  assert.equal(committed.clearedByUser, true);
  assert.equal(committed.weightsByDate["2026-12-25"], 62.4);
  assert.equal(committed.targetWeightKg, 56.0);
  assert.equal(committed.waterGoalMl, 1750);
  assert.equal(committed.dayModeByDate["2026-12-25"], "training");
  assert.equal(committed.plannedGoalType, "loseFast");
  assert.equal(committed.goalByDate["2026-12-25"], committed.goal);
  assert.ok(committed.goal >= 1200 && committed.goal < 2000);
});

test("multi-item quick parse batches, time-smart meal category, and meal draft portion scaler work cleanly", () => {
  // Clause splitting across EN/ZH separators
  assert.deepEqual(splitQuickMealClauses("200g rice, 2 egg"), ["200g rice", "2 egg"]);
  assert.deepEqual(splitQuickMealClauses("200g 米饭、2 鸡蛋"), ["200g 米饭", "2 鸡蛋"]);
  assert.deepEqual(splitQuickMealClauses("150g 鸡胸肉 + 250ml 牛奶"), ["150g 鸡胸肉", "250ml 牛奶"]);
  assert.deepEqual(splitQuickMealClauses("1 苹果和1 香蕉"), ["1 苹果", "1 香蕉"]);
  assert.deepEqual(splitQuickMealClauses("   "), []);

  // Batch parsing totals & single-item null fallback
  assert.equal(parseQuickMealBatch("200g rice", "en"), null);

  const enBatch = parseQuickMealBatch("200g rice, 2 egg", "en");
  assert.ok(enBatch);
  assert.equal(enBatch.items.length, 2);
  assert.equal(enBatch.totalCalories, enBatch.items[0].calories + enBatch.items[1].calories);
  assert.equal(
    enBatch.totalProteinG,
    Math.round((enBatch.items[0].proteinG + enBatch.items[1].proteinG) * 10) / 10
  );

  const zhBatch = parseQuickMealBatch("200g 米饭、2 鸡蛋", "zh-CN");
  assert.ok(zhBatch);
  assert.equal(zhBatch.items.length, 2);
  assert.ok(zhBatch.totalCalories > 250);

  const plusBatch = parseQuickMealBatch("150g 鸡胸肉 + 250ml 牛奶", "zh-CN");
  assert.ok(plusBatch);
  assert.equal(plusBatch.items.length, 2);

  const heBatch = parseQuickMealBatch("1 苹果和1 香蕉", "zh-CN");
  assert.ok(heBatch);
  assert.equal(heBatch.items.length, 2);

  // Time-smart default meal category
  assert.equal(suggestMealCategoryByHour(7), "Breakfast");
  assert.equal(suggestMealCategoryByHour(12), "Lunch");
  assert.equal(suggestMealCategoryByHour(15), "Snack");
  assert.equal(suggestMealCategoryByHour(19), "Dinner");
  assert.equal(suggestMealCategoryByHour(23), "Snack");
  assert.equal(suggestMealCategoryByHour(2), "Snack");

  // Meal draft portion scaling (0.5x / 1.5x / 2x, bounds & empty preservation)
  const baseDraft = {
    calories: "400",
    protein: "25.5",
    carbs: "40",
    fat: "12.2",
    fiber: "",
    sodium: "500",
  };
  assert.deepEqual(scaleMealDraftValues(baseDraft, 0.5), {
    calories: "200",
    protein: "12.8",
    carbs: "20",
    fat: "6.1",
    fiber: "",
    sodium: "250",
  });
  assert.deepEqual(scaleMealDraftValues(baseDraft, 1.5), {
    calories: "600",
    protein: "38.3",
    carbs: "60",
    fat: "18.3",
    fiber: "",
    sodium: "750",
  });
  assert.deepEqual(
    scaleMealDraftValues(
      { calories: "3500", protein: "600", carbs: "100", fat: "50", fiber: "150", sodium: "15000" },
      2
    ),
    { calories: "5000", protein: "1000", carbs: "200", fat: "100", fiber: "200", sodium: "20000" }
  );
  assert.deepEqual(scaleMealDraftValues(baseDraft, 0), baseDraft);
});

test("phase 1 consistency: exercise budget parity, live weight, Goal ETA fallback, Adaptive TDEE inference, micros coverage, and unmatched quick-parse clauses", () => {
  // 1) Calendar & WeeklyInsight obey eatBackExerciseCalories identically
  const meals = {
    "2026-12-20": [{ id: "m1", name: "Dinner", calories: 2200, category: "Dinner" as const, createdAt: "t" }],
  };
  const exercises = {
    "2026-12-20": [{ id: "e1", name: "Run", minutes: 30, caloriesBurned: 300, createdAt: "t" }],
  };
  const calOff = buildMonthCalendar("2026-12", meals, {}, 2000, "2026-12-20", {
    exerciseByDate: exercises,
    eatBackExerciseCalories: false,
  });
  const dayOff = calOff.days.find((d) => d.date === "2026-12-20");
  assert.equal(dayOff?.status, "over");
  assert.equal(dayOff?.burned, 0);
  assert.equal(dayOff?.effectiveGoal, 2000);

  const calOn = buildMonthCalendar("2026-12", meals, {}, 2000, "2026-12-20", {
    exerciseByDate: exercises,
    eatBackExerciseCalories: true,
  });
  const dayOn = calOn.days.find((d) => d.date === "2026-12-20");
  assert.equal(dayOn?.status, "within");
  assert.equal(dayOn?.burned, 300);
  assert.equal(dayOn?.effectiveGoal, 2300);

  const insightOff = calculateWeeklyInsight(meals, {}, 2000, {}, "2026-12-20", "maintain", exercises, false);
  assert.equal(insightOff.onTargetDays, 0);
  assert.equal(insightOff.weeklyNetKcal, 2200);
  const insightOn = calculateWeeklyInsight(meals, {}, 2000, {}, "2026-12-20", "maintain", exercises, true);
  assert.equal(insightOn.onTargetDays, 1);
  assert.equal(insightOn.weeklyNetKcal, 1900);

  // 2) Latest weight helper, observed rate, and Goal ETA fallback when goalType is ""
  const weights = {
    "2026-12-01": 72.0,
    "2026-12-10": 71.2,
    "2026-12-20": 70.0,
  };
  assert.equal(getLatestWeightKg(weights)?.weight, 70.0);
  assert.equal(getLatestWeightKg(weights, "2026-12-15")?.weight, 71.2);
  const observedRate = computeObservedDailyWeightRate(getSortedWeightEntries(weights));
  assert.ok(observedRate !== null && observedRate < 0);
  const observedEta = calculateGoalProjection(70.0, 66.0, "", "2026-12-20", {
    observedDailyKgChange: observedRate,
  });
  assert.equal(observedEta.status, "onTrack");
  assert.ok(observedEta.estimatedDays !== null && observedEta.estimatedDays > 0);

  // 3) Adaptive TDEE infers goal direction from target weight when goalType is ""
  const sample = buildSampleDataset("2026-12-20", "en");
  const inferredLoss = estimateAdaptiveTdee({
    entriesByDate: sample.entriesByDate,
    weightsByDate: sample.weightsByDate,
    referenceDate: "2026-12-20",
    staticTdee: 2500,
    goalType: "",
    sex: "male",
    targetWeightKg: 64.0,
    currentWeightKg: 68.4,
  });
  assert.equal(inferredLoss.status, "ready");
  assert.ok(
    inferredLoss.suggestedGoalKcal !== null &&
      inferredLoss.adaptiveTdee !== null &&
      inferredLoss.suggestedGoalKcal < inferredLoss.adaptiveTdee
  );

  // 4) Fiber & sodium metadata covers every built-in food item and scales cleanly
  for (const item of STARTER_FOOD_LIBRARY) {
    const micros = getFoodMicrosPer100g(item.id);
    assert.ok(micros !== null, `Missing fiber/sodium metadata for ${item.id}`);
    assert.ok(typeof item.per100g.fiberG === "number" && item.per100g.fiberG >= 0);
    assert.ok(typeof item.per100g.sodiumMg === "number" && item.per100g.sodiumMg >= 0);
  }
  const oats = STARTER_FOOD_LIBRARY.find((item) => item.id === "oatmeal-dry");
  assert.ok(oats);
  const oatsScaled = scaleFoodByGrams(oats, 50, "en");
  assert.equal(oatsScaled.fiberG, 5.3);
  assert.equal(oatsScaled.sodiumMg, 2);
  const oatsMult = scaleStarterFood(oats, 2, "en");
  assert.equal(typeof oatsMult.fiberG, "number");
  assert.equal(typeof oatsMult.sodiumMg, "number");
  const oatsQuick = parseQuickMealText("50g oatmeal", "en");
  assert.equal(oatsQuick[0]?.fiberG, 5.3);

  // 5) Custom recipe micros summary & starter conversion
  const recipeWithMicros = calculateRecipeSummary(
    [
      {
        foodId: "oatmeal-dry",
        name: "Oats",
        grams: 100,
        calories: 377,
        proteinG: 10.1,
        carbsG: 67.4,
        fatG: 6.7,
        fiberG: 10.6,
        sodiumMg: 4,
      },
      {
        foodId: "soy-sauce",
        name: "Soy sauce",
        grams: 10,
        calories: 6,
        proteinG: 0.6,
        carbsG: 0.8,
        fatG: 0,
        fiberG: 0.1,
        sodiumMg: 576,
      },
    ],
    2
  );
  assert.equal(recipeWithMicros.perServingFiberG, 5.4);
  assert.equal(recipeWithMicros.perServingSodiumMg, 290);
  const customWithMicros = customFoodToStarterItem({
    id: "cf-micro",
    name: "Fiber Bowl",
    servingLabel: "1 bowl",
    defaultServingG: 200,
    category: "Breakfast",
    per100g: { calories: 150, proteinG: 8, carbsG: 20, fatG: 4, fiberG: 4.5, sodiumMg: 120 },
    createdAt: "2026-12-20T00:00:00.000Z",
  });
  assert.equal(customWithMicros.fiberG, 9);
  assert.equal(customWithMicros.sodiumMg, 240);

  // 6) Quick-Parse batch surfaces unmatched clauses without silently dropping them
  const partialBatch = parseQuickMealBatch("200g rice, mystery unicorns", "en");
  assert.ok(partialBatch);
  assert.equal(partialBatch.items.length, 1);
  assert.deepEqual(partialBatch.unmatchedClauses, ["mystery unicorns"]);
  assert.equal(parseQuickMealBatch("totallyunknownfoo, mysterybarbaz", "en"), null);

  // 7) eatBackExerciseCalories & custom food micros round-trip across backup, cloudSync & 3-way merge
  sample.eatBackExerciseCalories = true;
  sample.customFoods = [
    {
      id: "cf-rt",
      name: "Oat Bowl",
      servingLabel: "1 bowl",
      defaultServingG: 200,
      category: "Breakfast",
      per100g: { calories: 180, proteinG: 9, carbsG: 26, fatG: 4, fiberG: 5.5, sodiumMg: 110 },
      createdAt: "2026-12-20T00:00:00.000Z",
    },
  ];
  const backupRt = parseBackupJson(serializeBackupJson(sample, "2026-12-20T12:00:00.000Z"));
  assert.equal(backupRt.state?.eatBackExerciseCalories, true);
  assert.equal(backupRt.state?.customFoods[0].per100g.fiberG, 5.5);
  assert.equal(backupRt.state?.customFoods[0].per100g.sodiumMg, 110);

  const cloudBundle = trackerStateToRows("user-1", sample, "en");
  assert.equal(cloudBundle.settings?.eat_back_exercise_calories, true);
  assert.equal(cloudBundle.customFoods[0].fiber_per_100g, 5.5);
  assert.equal(cloudBundle.customFoods[0].sodium_mg_per_100g, 110);
  const cloudRt = rowsToTrackerState(cloudBundle);
  assert.equal(cloudRt.state.eatBackExerciseCalories, true);
  assert.equal(cloudRt.state.customFoods[0].per100g.fiberG, 5.5);
  assert.equal(cloudRt.state.customFoods[0].per100g.sodiumMg, 110);

  const baseState = createEmptyTrackerState(true);
  const localState = { ...structuredClone(baseState), eatBackExerciseCalories: true };
  const merged = mergeTrackerStates({
    base: baseState,
    local: localState,
    remote: structuredClone(baseState),
    localLanguage: "en",
    remoteLanguage: "en",
    lastLocalEditAt: "2026-12-20T12:00:00.000Z",
    lastRemoteUpdatedAt: "2026-12-20T11:59:00.000Z",
    localDirty: true,
  });
  assert.equal(merged.merged.eatBackExerciseCalories, true);
  assert.equal(merged.shouldPush, true);
});

test("phase 2A: units conversions, fasting backdating/history/discard, weekly check-in prompt, and cloud/backup round-trip", () => {
  // 1) Units helpers keep canonical metric accurate
  assert.equal(kgToDisplayWeight(70, "metric"), 70);
  assert.equal(kgToDisplayWeight(70, "imperial"), 154.3);
  assert.equal(displayWeightToKg(154.3, "imperial"), 70);
  assert.equal(cmToDisplayLength(100, "imperial"), 39.4);
  assert.equal(displayLengthToCm(39.4, "imperial"), 100.1);
  assert.deepEqual(cmToFeetInches(177.8), { feet: 5, inches: 10 });
  assert.equal(feetInchesToCm(5, 10), 177.8);
  assert.equal(mlToDisplayWater(250, "imperial"), 8);
  assert.equal(displayWaterToMl(8, "imperial"), 237);
  assert.equal(getWaterStepMl("metric"), 250);
  assert.equal(getWaterStepMl("imperial"), 237);
  assert.equal(getWaterDoubleStepMl("imperial"), 473);
  assert.equal(formatWaterCompact(1250, "metric"), "1250 ml");
  assert.equal(formatWaterCompact(1250, "imperial"), "42 oz");

  // 2) Fasting adjust start, complete with history, sanitize, and discard
  const nowMs = Date.parse("2026-12-26T12:00:00.000Z");
  const startIso = "2026-12-26T10:00:00.000Z";
  const backdated = adjustFastingStartTime(
    { protocol: "16:8", startedAt: startIso, completedCount: 2 },
    -120,
    nowMs
  );
  assert.equal(backdated.startedAt, "2026-12-26T08:00:00.000Z");
  // Cannot move start into the future
  const clampedFuture = adjustFastingStartTime(backdated, 600, nowMs);
  assert.equal(clampedFuture.startedAt, new Date(nowMs).toISOString());

  const longFastStart = "2026-12-25T19:00:00.000Z"; // 17h before nowMs
  const completed = completeFastingSession(
    { protocol: "16:8", startedAt: longFastStart, completedCount: 2 },
    nowMs,
    () => "fast-1"
  );
  assert.equal(completed.startedAt, null);
  assert.equal(completed.completedCount, 3);
  assert.equal(completed.history?.length, 1);
  assert.equal(completed.history?.[0].reached, true);
  assert.equal(completed.history?.[0].durationMin, 17 * 60);

  const sanitizedFast = sanitizeFastingState({
    protocol: "16:8",
    startedAt: null,
    completedCount: 3,
    history: [
      completed.history?.[0],
      { id: "bad", protocol: "99:9", startedAt: "x", endedAt: "y", durationMin: 0, reached: false },
    ],
  });
  assert.equal(sanitizedFast.history?.length, 1);

  const discarded = discardActiveFast({
    protocol: "16:8",
    startedAt: startIso,
    completedCount: 3,
    history: completed.history,
  });
  assert.equal(discarded.startedAt, null);
  assert.equal(discarded.completedCount, 3);
  assert.equal(discarded.history?.length, 1);

  // 3) Weekly Adaptive TDEE check-in prompt rules
  const sample = buildSampleDataset("2026-12-20", "en");
  const readyResult = estimateAdaptiveTdee({
    entriesByDate: sample.entriesByDate,
    weightsByDate: sample.weightsByDate,
    referenceDate: "2026-12-20",
    staticTdee: 2546,
    goalType: "loseFast",
    sex: "male",
  });
  assert.equal(
    shouldShowAdaptiveCheckInPrompt({
      result: readyResult,
      currentGoalKcal: (readyResult.suggestedGoalKcal ?? 2000) + 120,
      todayISO: "2026-12-20",
      lastCheckInDate: null,
    }),
    true
  );
  assert.equal(
    shouldShowAdaptiveCheckInPrompt({
      result: readyResult,
      currentGoalKcal: (readyResult.suggestedGoalKcal ?? 2000) + 120,
      todayISO: "2026-12-20",
      lastCheckInDate: "2026-12-17",
    }),
    false
  );
  assert.equal(
    shouldShowAdaptiveCheckInPrompt({
      result: readyResult,
      currentGoalKcal: (readyResult.suggestedGoalKcal ?? 2000) + 120,
      todayISO: "2026-12-20",
      lastCheckInDate: "2026-12-10",
    }),
    true
  );

  // 4) Chart maxTargetSpread supports Imperial lb target lines
  const lbGeom = buildChartGeometry(
    [
      { date: "2026-12-15", weight: 165.0 },
      { date: "2026-12-20", weight: 164.0 },
    ],
    360,
    200,
    { targetWeightKg: 150.0, maxTargetSpread: 22 }
  );
  assert.ok(lbGeom && typeof lbGeom.targetY === "number");

  // 5) Round-trip unitSystem, themeMode, lastAdaptiveCheckInDate & fasting history
  sample.unitSystem = "imperial";
  sample.themeMode = "dark";
  sample.lastAdaptiveCheckInDate = "2026-12-20";
  sample.fastingState.history = completed.history;

  const backupRt = parseBackupJson(serializeBackupJson(sample, "2026-12-20T12:00:00.000Z"));
  assert.equal(backupRt.state?.unitSystem, "imperial");
  assert.equal(backupRt.state?.themeMode, "dark");
  assert.equal(backupRt.state?.lastAdaptiveCheckInDate, "2026-12-20");
  assert.equal(backupRt.state?.fastingState.history?.length, 1);

  const cloudBundle = trackerStateToRows("user-2", sample, "en");
  assert.equal(cloudBundle.settings?.unit_system, "imperial");
  assert.equal(cloudBundle.settings?.theme_mode, "dark");
  assert.equal(cloudBundle.settings?.last_adaptive_checkin_date, "2026-12-20");
  assert.equal(cloudBundle.settings?.fasting_history?.length, 1);

  const cloudRt = rowsToTrackerState(cloudBundle);
  assert.equal(cloudRt.state.unitSystem, "imperial");
  assert.equal(cloudRt.state.themeMode, "dark");
  assert.equal(cloudRt.state.lastAdaptiveCheckInDate, "2026-12-20");
  assert.equal(cloudRt.state.fastingState.history?.length, 1);

  const base = createEmptyTrackerState(true);
  const local = { ...structuredClone(base), unitSystem: "imperial" as const, themeMode: "dark" as const };
  const merged = mergeTrackerStates({
    base,
    local,
    remote: structuredClone(base),
    localLanguage: "en",
    remoteLanguage: "en",
    lastLocalEditAt: "2026-12-20T12:00:00.000Z",
    lastRemoteUpdatedAt: "2026-12-20T11:00:00.000Z",
    localDirty: true,
  });
  assert.equal(merged.merged.unitSystem, "imperial");
  assert.equal(merged.merged.themeMode, "dark");
});

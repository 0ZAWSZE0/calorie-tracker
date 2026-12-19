const STORAGE_KEY = "calorieTrackerData.v1";
const DEFAULT_GOAL = 2000;
const CATEGORIES = ["Breakfast", "Lunch", "Dinner", "Snack"];
const CATEGORY_KEYS = {
  Breakfast: "categoryBreakfast",
  Lunch: "categoryLunch",
  Dinner: "categoryDinner",
  Snack: "categorySnack",
};
const GOAL_NAME_KEYS = {
  loseFast: "planGoalNameLoseFast",
  loseMild: "planGoalNameLoseMild",
  maintain: "planGoalNameMaintain",
  gainMild: "planGoalNameGainMild",
  gainFast: "planGoalNameGainFast",
};

const I18n = window.CalorieI18n;
const Planner = window.CaloriePlanner;
const WeightTracker = window.CalorieWeight;
const Calendar = window.CalorieCalendar;
const SampleData = window.CalorieSampleData;

const languageSelect = document.getElementById("language-select");
const prevDayBtn = document.getElementById("prev-day-btn");
const nextDayBtn = document.getElementById("next-day-btn");
const datePicker = document.getElementById("date-picker");
const todayBtn = document.getElementById("today-btn");
const tabButtons = Array.from(document.querySelectorAll("[data-tab-target]"));
const tabPanels = Array.from(document.querySelectorAll("[data-tab-panel]"));
const consumedEl = document.getElementById("consumed-calories");
const goalEl = document.getElementById("goal-calories");
const goalPlanBadgeEl = document.getElementById("goal-plan-badge");
const remainingLabelEl = document.getElementById("remaining-label");
const remainingEl = document.getElementById("remaining-calories");
const progressTrack = document.getElementById("progress-track");
const progressFill = document.getElementById("progress-fill");
const progressNote = document.getElementById("progress-note");
const goalForm = document.getElementById("goal-form");
const goalInput = document.getElementById("goal-input");
const goalErrorEl = document.getElementById("goal-error");
const plannerForm = document.getElementById("planner-form");
const planSexSelect = document.getElementById("plan-sex");
const planAgeInput = document.getElementById("plan-age");
const planHeightInput = document.getElementById("plan-height");
const planWeightInput = document.getElementById("plan-weight");
const planActivitySelect = document.getElementById("plan-activity");
const planGoalSelect = document.getElementById("plan-goal");
const plannerErrorEl = document.getElementById("planner-error");
const planStatusNoteEl = document.getElementById("plan-status-note");
const planResultEl = document.getElementById("plan-result");
const planBmrEl = document.getElementById("plan-bmr-value");
const planTdeeEl = document.getElementById("plan-tdee-value");
const planTargetEl = document.getElementById("plan-target-value");
const planDeltaNoteEl = document.getElementById("plan-delta-note");
const planSafetyNoteEl = document.getElementById("plan-safety-note");
const entryForm = document.getElementById("entry-form");
const foodNameInput = document.getElementById("food-name");
const foodCaloriesInput = document.getElementById("food-calories");
const foodCategorySelect = document.getElementById("food-category");
const formErrorEl = document.getElementById("form-error");
const categorySummaryEl = document.getElementById("category-summary");
const entriesListEl = document.getElementById("entries-list");
const emptyStateEl = document.getElementById("empty-state");
const clearDayBtn = document.getElementById("clear-day-btn");
const weightRangeSelect = document.getElementById("weight-range");
const weightLatestEl = document.getElementById("weight-latest-value");
const weightChangeEl = document.getElementById("weight-change-value");
const weightAverageEl = document.getElementById("weight-average-value");
const weightForm = document.getElementById("weight-form");
const weightDateInput = document.getElementById("weight-date");
const weightInput = document.getElementById("weight-input");
const weightErrorEl = document.getElementById("weight-error");
const weightChartEmptyEl = document.getElementById("weight-chart-empty");
const weightChartEl = document.getElementById("weight-chart");
const weightChartHintEl = document.getElementById("weight-chart-hint");
const weightHistoryWrapEl = document.getElementById("weight-history-wrap");
const weightListEl = document.getElementById("weight-list");
const calendarThisMonthBtn = document.getElementById("calendar-this-month-btn");
const prevMonthBtn = document.getElementById("prev-month-btn");
const nextMonthBtn = document.getElementById("next-month-btn");
const calendarMonthLabelEl = document.getElementById("calendar-month-label");
const calendarDaysLoggedEl = document.getElementById("calendar-days-logged");
const calendarOnTargetEl = document.getElementById("calendar-on-target");
const calendarDailyAvgEl = document.getElementById("calendar-daily-avg");
const calendarStreakEl = document.getElementById("calendar-streak");
const calendarGridEl = document.getElementById("calendar-grid");
const calendarDetailDateEl = document.getElementById("calendar-detail-date");
const calendarDetailBadgeEl = document.getElementById("calendar-detail-badge");
const calendarDetailSummaryEl = document.getElementById("calendar-detail-summary");
const calendarDetailCategoriesEl = document.getElementById("calendar-detail-categories");
const calendarOpenDayBtn = document.getElementById("calendar-open-day-btn");
const sampleDataBannerEl = document.getElementById("sample-data-banner");
const clearSampleBtn = document.getElementById("clear-sample-btn");
const loadSampleBtn = document.getElementById("load-sample-btn");
const clearAllBtn = document.getElementById("clear-all-btn");

/**
 * Returns today's local date as YYYY-MM-DD so timezone offsets never shift the day.
 */
function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftISODate(dateStr, deltaDays) {
  const [year, month, day] = dateStr.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function createEntryId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadState(initialLang) {
  const emptyState = {
    goal: DEFAULT_GOAL,
    entriesByDate: {},
    goalByDate: {},
    weightsByDate: {},
    profile: null,
    plannedGoalType: "",
    isSampleData: false,
    clearedByUser: false,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = SampleData.buildSampleDataset(getTodayISO(), initialLang);
      saveState(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    const goal =
      typeof parsed.goal === "number" && parsed.goal >= 200 && parsed.goal <= 10000
        ? Math.round(parsed.goal)
        : DEFAULT_GOAL;
    const entriesByDate =
      parsed.entriesByDate && typeof parsed.entriesByDate === "object"
        ? parsed.entriesByDate
        : {};
    const goalByDate = Calendar.sanitizeGoalMap(parsed.goalByDate);
    const weightsByDate = WeightTracker.sanitizeWeightsMap(parsed.weightsByDate);
    const profile =
      parsed.profile && Planner.validateProfile(parsed.profile) === "" ? parsed.profile : null;
    const plannedGoalType =
      typeof parsed.plannedGoalType === "string" &&
      Object.prototype.hasOwnProperty.call(GOAL_NAME_KEYS, parsed.plannedGoalType)
        ? parsed.plannedGoalType
        : "";
    const isSampleData = Boolean(parsed.isSampleData);
    const clearedByUser = Boolean(parsed.clearedByUser);

    if (
      !clearedByUser &&
      Object.keys(entriesByDate).length === 0 &&
      Object.keys(weightsByDate).length === 0 &&
      !profile
    ) {
      const seeded = SampleData.buildSampleDataset(getTodayISO(), initialLang);
      saveState(seeded);
      return seeded;
    }

    return {
      goal,
      entriesByDate,
      goalByDate,
      weightsByDate,
      profile,
      plannedGoalType,
      isSampleData,
      clearedByUser,
    };
  } catch {
    return emptyState;
  }
}

function saveState(nextState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
  } catch {
    // Ignore storage quota or private-mode errors so the UI still works in memory.
  }
}

let currentLanguage = I18n.detectInitialLanguage();
let state = loadState(currentLanguage);
let selectedDate = getTodayISO();
let calendarMonthKey = selectedDate.slice(0, 7);
let selectedCalendarDate = selectedDate;
let activeEntryErrorKey = "";
let activeGoalErrorKey = "";
let activePlannerErrorKey = "";
let activeWeightErrorKey = "";
let activePlanStatusCalories = null;

function t(key, params) {
  return I18n.translate(currentLanguage, key, params);
}

function getCategoryLabel(category) {
  const translationKey = CATEGORY_KEYS[category];
  return translationKey ? t(translationKey) : category;
}

function populateLanguageSelector() {
  languageSelect.replaceChildren();
  for (const lang of I18n.LANGUAGES) {
    const option = document.createElement("option");
    option.value = lang.code;
    option.textContent = lang.label;
    languageSelect.appendChild(option);
  }
  languageSelect.value = currentLanguage;
}

function getGoalForDate(dateKey) {
  return Calendar.resolveDayGoal(dateKey, state.goalByDate, state.goal);
}

function getEntriesForDate(dateKey) {
  const list = state.entriesByDate[dateKey];
  return Array.isArray(list) ? list : [];
}

function sumCalories(entries) {
  return entries.reduce((total, item) => total + item.calories, 0);
}

function sumByCategory(entries) {
  const totals = Object.fromEntries(CATEGORIES.map((category) => [category, 0]));
  for (const entry of entries) {
    if (Object.prototype.hasOwnProperty.call(totals, entry.category)) {
      totals[entry.category] += entry.calories;
    }
  }
  return totals;
}

function renderInlineError(element, errorKey) {
  if (!errorKey) {
    element.hidden = true;
    element.textContent = "";
    return;
  }
  element.textContent = t(errorKey);
  element.hidden = false;
}

function setEntryError(errorKey) {
  activeEntryErrorKey = errorKey;
  renderInlineError(formErrorEl, activeEntryErrorKey);
}

function setGoalError(errorKey) {
  activeGoalErrorKey = errorKey;
  renderInlineError(goalErrorEl, activeGoalErrorKey);
}

function setPlannerError(errorKey) {
  activePlannerErrorKey = errorKey;
  renderInlineError(plannerErrorEl, activePlannerErrorKey);
}

function setWeightError(errorKey) {
  activeWeightErrorKey = errorKey;
  renderInlineError(weightErrorEl, activeWeightErrorKey);
}

function syncWeightFormForDate(dateStr) {
  weightDateInput.value = dateStr;
  const savedWeight = state.weightsByDate[dateStr];
  weightInput.value = typeof savedWeight === "number" ? savedWeight.toFixed(1) : "";
}

function parseNumericField(input) {
  const trimmed = input.value.trim();
  return trimmed === "" ? Number.NaN : Number(trimmed);
}

function readPlannerInputs() {
  return {
    sex: planSexSelect.value,
    age: parseNumericField(planAgeInput),
    heightCm: parseNumericField(planHeightInput),
    weightKg: parseNumericField(planWeightInput),
    activity: planActivitySelect.value,
    goal: planGoalSelect.value,
  };
}

function populatePlannerForm(profile) {
  if (!profile) return;
  planSexSelect.value = profile.sex;
  planAgeInput.value = String(profile.age);
  planHeightInput.value = String(profile.heightCm);
  planWeightInput.value = String(profile.weightKg);
  planActivitySelect.value = profile.activity;
  planGoalSelect.value = profile.goal;
}

function focusPlannerErrorField(errorKey) {
  const fieldMap = {
    errorPlanSexInvalid: planSexSelect,
    errorPlanAgeRange: planAgeInput,
    errorPlanHeightRange: planHeightInput,
    errorPlanWeightRange: planWeightInput,
    errorPlanActivityInvalid: planActivitySelect,
    errorPlanGoalInvalid: planGoalSelect,
  };
  const target = fieldMap[errorKey];
  if (target) target.focus();
}

function setActiveTab(tabName) {
  for (const btn of tabButtons) {
    const isActive = btn.dataset.tabTarget === tabName;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  }
  for (const panel of tabPanels) {
    panel.hidden = panel.dataset.tabPanel !== tabName;
  }
}

function renderPlanStatusNote() {
  if (activePlanStatusCalories === null) {
    planStatusNoteEl.hidden = true;
    planStatusNoteEl.textContent = "";
    return;
  }
  planStatusNoteEl.textContent = t("planAppliedStatus", {
    calories: activePlanStatusCalories,
  });
  planStatusNoteEl.hidden = false;
}

function applyCaloriePlan(profile, showErrorOnInvalid, showAppliedNotice = false) {
  const plan = Planner.calculateCaloriePlan(profile);
  if (plan.errorKey) {
    if (showErrorOnInvalid) {
      activePlanStatusCalories = null;
      setPlannerError(plan.errorKey);
      renderPlanStatusNote();
      focusPlannerErrorField(plan.errorKey);
    }
    return false;
  }

  setPlannerError("");
  setGoalError("");
  state.profile = { ...profile };
  state.goal = plan.targetCalories;
  state.goalByDate[selectedDate] = plan.targetCalories;
  state.goalByDate[getTodayISO()] = plan.targetCalories;
  state.plannedGoalType = profile.goal;
  activePlanStatusCalories = showAppliedNotice ? plan.targetCalories : null;
  saveState(state);
  renderAll();
  return true;
}

function renderSummary(entries) {
  const consumed = sumCalories(entries);
  const dayGoal = getGoalForDate(selectedDate);
  const diff = dayGoal - consumed;
  const isOver = diff < 0;
  const rawPercent = dayGoal > 0 ? Math.round((consumed / dayGoal) * 100) : 0;
  const barPercent = Math.min(rawPercent, 100);

  consumedEl.textContent = String(consumed);
  goalEl.textContent = String(dayGoal);
  if (!activeGoalErrorKey) {
    goalInput.value = String(state.goal);
  }

  if (state.plannedGoalType && GOAL_NAME_KEYS[state.plannedGoalType]) {
    goalPlanBadgeEl.textContent = t("planAppliedBadge", {
      goal: t(GOAL_NAME_KEYS[state.plannedGoalType]),
    });
    goalPlanBadgeEl.hidden = false;
  } else {
    goalPlanBadgeEl.hidden = true;
    goalPlanBadgeEl.textContent = "";
  }

  remainingLabelEl.textContent = t(isOver ? "overGoalLabel" : "remainingLabel");
  remainingEl.textContent = String(Math.abs(diff));
  remainingEl.parentElement.classList.toggle("is-over", isOver);

  progressFill.style.width = `${barPercent}%`;
  progressFill.classList.toggle("is-over", isOver);
  progressFill.classList.toggle("is-near", !isOver && rawPercent >= 85);
  progressTrack.setAttribute("aria-valuenow", String(barPercent));

  progressNote.textContent = isOver
    ? t("progressOverGoal", { percent: rawPercent, over: Math.abs(diff) })
    : t("progressWithinGoal", { percent: rawPercent });
}

function renderCategorySummary(entries) {
  const totals = sumByCategory(entries);
  const unit = t("unitKcal");
  categorySummaryEl.replaceChildren();

  for (const category of CATEGORIES) {
    const tile = document.createElement("div");
    tile.className = "category-tile";

    const label = document.createElement("span");
    label.textContent = getCategoryLabel(category);

    const value = document.createElement("strong");
    value.textContent = `${totals[category]} ${unit}`;

    tile.append(label, value);
    categorySummaryEl.appendChild(tile);
  }
}

function renderEntries(entries) {
  entriesListEl.replaceChildren();
  const hasEntries = entries.length > 0;
  const unit = t("unitKcal");
  emptyStateEl.hidden = hasEntries;
  clearDayBtn.hidden = !hasEntries;

  for (const entry of entries) {
    const item = document.createElement("li");
    item.className = "entry-item";

    const main = document.createElement("div");
    main.className = "entry-main";

    const badge = document.createElement("span");
    badge.className = `badge badge-${entry.category.toLowerCase()}`;
    badge.textContent = getCategoryLabel(entry.category);

    const name = document.createElement("span");
    name.className = "entry-name";
    name.textContent = entry.name;

    main.append(badge, name);

    const actions = document.createElement("div");
    actions.className = "entry-actions";

    const calories = document.createElement("span");
    calories.className = "entry-calories";
    calories.textContent = `${entry.calories} ${unit}`;

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = t("deleteButton");
    deleteBtn.dataset.entryId = entry.id;
    deleteBtn.setAttribute("aria-label", t("deleteEntryAria", { name: entry.name }));

    actions.append(calories, deleteBtn);
    item.append(main, actions);
    entriesListEl.appendChild(item);
  }
}

function renderPlannerResult() {
  if (!state.profile) {
    planResultEl.hidden = true;
    return;
  }

  const plan = Planner.calculateCaloriePlan(state.profile);
  if (plan.errorKey) {
    planResultEl.hidden = true;
    return;
  }

  planResultEl.hidden = false;
  planBmrEl.textContent = String(plan.bmr);
  planTdeeEl.textContent = String(plan.tdee);
  planTargetEl.textContent = String(plan.targetCalories);

  const goalName = t(GOAL_NAME_KEYS[plan.goal]);
  if (plan.actualOffset < 0) {
    planDeltaNoteEl.textContent = t("planDeltaDeficit", {
      goal: goalName,
      offset: Math.abs(plan.actualOffset),
    });
  } else if (plan.actualOffset > 0) {
    planDeltaNoteEl.textContent = t("planDeltaSurplus", {
      goal: goalName,
      offset: plan.actualOffset,
    });
  } else {
    planDeltaNoteEl.textContent = t("planDeltaMaintain", { goal: goalName });
  }

  if (plan.safetyFloorApplied) {
    planSafetyNoteEl.textContent = t("planSafetyNote", { floor: plan.safetyFloor });
    planSafetyNoteEl.hidden = false;
  } else {
    planSafetyNoteEl.hidden = true;
    planSafetyNoteEl.textContent = "";
  }
}

function renderWeightHistory(filteredEntries, sortedAllEntries, unit) {
  weightListEl.replaceChildren();
  const hasEntries = filteredEntries.length > 0;
  weightHistoryWrapEl.hidden = !hasEntries;
  if (!hasEntries) return;

  const previousByDate = new Map();
  for (let i = 1; i < sortedAllEntries.length; i += 1) {
    const delta = WeightTracker.round1(
      sortedAllEntries[i].weight - sortedAllEntries[i - 1].weight
    );
    previousByDate.set(sortedAllEntries[i].date, delta);
  }

  for (let i = filteredEntries.length - 1; i >= 0; i -= 1) {
    const entry = filteredEntries[i];
    const item = document.createElement("li");
    item.className = "entry-item";

    const main = document.createElement("div");
    main.className = "entry-main";

    const dateSpan = document.createElement("span");
    dateSpan.className = "entry-name";
    dateSpan.textContent = entry.date;
    main.appendChild(dateSpan);

    if (previousByDate.has(entry.date)) {
      const delta = previousByDate.get(entry.date);
      const deltaSpan = document.createElement("span");
      deltaSpan.className = "weight-delta";
      const sign = delta > 0 ? "+" : "";
      deltaSpan.textContent = `(${sign}${delta.toFixed(1)} ${unit})`;
      main.appendChild(deltaSpan);
    }

    const actions = document.createElement("div");
    actions.className = "entry-actions";

    const weightSpan = document.createElement("span");
    weightSpan.className = "entry-calories";
    weightSpan.textContent = `${entry.weight.toFixed(1)} ${unit}`;

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = t("deleteButton");
    deleteBtn.dataset.weightDate = entry.date;
    deleteBtn.setAttribute("aria-label", t("deleteWeightAria", { date: entry.date }));

    actions.append(weightSpan, deleteBtn);
    item.append(main, actions);
    weightListEl.appendChild(item);
  }
}

function renderWeightSection() {
  const sorted = WeightTracker.getSortedWeightEntries(state.weightsByDate);
  const filtered = WeightTracker.filterWeightEntriesByRange(
    sorted,
    weightRangeSelect.value || "30d",
    getTodayISO()
  );
  const stats = WeightTracker.summarizeWeightEntries(filtered);
  const unit = t("unitKg");

  weightLatestEl.textContent = stats.latest !== null ? `${stats.latest.toFixed(1)} ${unit}` : "--";
  weightAverageEl.textContent =
    stats.average !== null ? `${stats.average.toFixed(1)} ${unit}` : "--";
  if (stats.change === null) {
    weightChangeEl.textContent = "--";
  } else {
    const sign = stats.change > 0 ? "+" : "";
    weightChangeEl.textContent = `${sign}${stats.change.toFixed(1)} ${unit}`;
  }

  if (filtered.length === 0) {
    weightChartEmptyEl.hidden = false;
    weightChartEl.hidden = true;
    weightChartEl.replaceChildren();
    weightChartHintEl.hidden = true;
    weightChartHintEl.textContent = "";
  } else {
    weightChartEmptyEl.hidden = true;
    weightChartEl.hidden = false;
    weightChartHintEl.hidden = false;
    weightChartHintEl.textContent =
      filtered.length === 1 ? t("weightChartSingleHint") : t("weightChartTip");

    WeightTracker.renderWeightChartSvg(document, weightChartEl, filtered, {
      ariaLabel: t("weightChartAria"),
      unit,
      onPointSelect: (pt) => {
        weightDateInput.value = pt.date;
        weightInput.value = pt.weight.toFixed(1);
        setWeightError("");
        weightInput.focus();
      },
    });
  }

  renderWeightHistory(filtered, sorted, unit);
}

function getCalendarStatusLabel(status) {
  if (status === "within") return t("calendarStatusWithin");
  if (status === "over") return t("calendarStatusOver");
  return t("calendarStatusEmpty");
}

function renderCalendarDetail() {
  const entries = getEntriesForDate(selectedCalendarDate);
  const consumed = sumCalories(entries);
  const dayGoal = getGoalForDate(selectedCalendarDate);
  const status = Calendar.getDayStatus(consumed, dayGoal, entries.length);

  calendarDetailDateEl.textContent = selectedCalendarDate;
  calendarDetailBadgeEl.textContent = getCalendarStatusLabel(status);
  calendarDetailBadgeEl.className = `detail-status-pill${
    status === "within" ? " is-within" : status === "over" ? " is-over" : ""
  }`;

  calendarDetailCategoriesEl.replaceChildren();
  if (entries.length === 0) {
    calendarDetailSummaryEl.textContent = t("calendarDetailEmpty", {
      date: selectedCalendarDate,
    });
    return;
  }

  calendarDetailSummaryEl.textContent = t("calendarDetailSummary", {
    consumed,
    goal: dayGoal,
    count: entries.length,
  });

  const byCategory = sumByCategory(entries);
  const unit = t("unitKcal");
  for (const category of CATEGORIES) {
    if (byCategory[category] <= 0) continue;
    const chip = document.createElement("span");
    chip.className = "detail-chip";
    chip.textContent = `${getCategoryLabel(category)}: ${byCategory[category]} ${unit}`;
    calendarDetailCategoriesEl.appendChild(chip);
  }
}

function renderCalendarSection() {
  const todayISO = getTodayISO();
  const data = Calendar.buildMonthCalendar(
    calendarMonthKey,
    state.entriesByDate,
    state.goalByDate,
    state.goal,
    todayISO
  );
  calendarMonthKey = data.monthKey;
  if (!selectedCalendarDate.startsWith(calendarMonthKey)) {
    selectedCalendarDate = todayISO.startsWith(calendarMonthKey)
      ? todayISO
      : `${calendarMonthKey}-01`;
  }

  calendarMonthLabelEl.textContent = Calendar.formatMonthLabel(calendarMonthKey, currentLanguage);
  calendarDaysLoggedEl.textContent = `${data.summary.loggedDays}/${data.summary.daysInMonth}`;
  calendarOnTargetEl.textContent =
    data.summary.onTargetRate !== null
      ? `${data.summary.onTargetDays}/${data.summary.loggedDays} (${data.summary.onTargetRate}%)`
      : "--";
  calendarDailyAvgEl.textContent =
    data.summary.averageCalories !== null
      ? `${data.summary.averageCalories} ${t("unitKcal")}`
      : "--";
  calendarStreakEl.textContent = t("calendarStreakValue", { days: data.summary.streak });

  calendarGridEl.replaceChildren();
  for (let i = 0; i < data.leadingBlanks; i += 1) {
    const spacer = document.createElement("div");
    spacer.className = "calendar-spacer";
    spacer.setAttribute("aria-hidden", "true");
    calendarGridEl.appendChild(spacer);
  }

  for (const dayInfo of data.days) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calendar-day";
    if (dayInfo.status === "within") cell.classList.add("is-within");
    if (dayInfo.status === "over") cell.classList.add("is-over");
    if (dayInfo.isToday) cell.classList.add("is-today");
    if (dayInfo.date === selectedCalendarDate) cell.classList.add("is-selected");
    cell.dataset.calendarDate = dayInfo.date;

    const statusText = getCalendarStatusLabel(dayInfo.status);
    cell.setAttribute(
      "aria-label",
      dayInfo.entryCount > 0
        ? t("calendarDayLoggedAria", {
            date: dayInfo.date,
            consumed: dayInfo.consumed,
            goal: dayInfo.goal,
            status: statusText,
          })
        : t("calendarDayEmptyAria", { date: dayInfo.date })
    );

    const numSpan = document.createElement("span");
    numSpan.className = "calendar-day-num";
    numSpan.textContent = String(dayInfo.day);

    const kcalSpan = document.createElement("span");
    kcalSpan.className = "calendar-day-kcal";
    kcalSpan.textContent = dayInfo.entryCount > 0 ? String(dayInfo.consumed) : "·";

    cell.append(numSpan, kcalSpan);
    calendarGridEl.appendChild(cell);
  }

  renderCalendarDetail();
}

function resetPlannerFormToDefaults() {
  planSexSelect.value = "male";
  planAgeInput.value = "";
  planHeightInput.value = "";
  planWeightInput.value = "";
  planActivitySelect.value = "moderate";
  planGoalSelect.value = "maintain";
}

function clearAllData() {
  state = {
    goal: DEFAULT_GOAL,
    entriesByDate: {},
    goalByDate: {},
    weightsByDate: {},
    profile: null,
    plannedGoalType: "",
    isSampleData: false,
    clearedByUser: true,
  };
  activeEntryErrorKey = "";
  activeGoalErrorKey = "";
  activePlannerErrorKey = "";
  activeWeightErrorKey = "";
  activePlanStatusCalories = null;
  resetPlannerFormToDefaults();
  syncWeightFormForDate(selectedDate);
  saveState(state);
  renderAll();
}

function loadSampleDataset() {
  state = SampleData.buildSampleDataset(getTodayISO(), currentLanguage);
  activeEntryErrorKey = "";
  activeGoalErrorKey = "";
  activePlannerErrorKey = "";
  activeWeightErrorKey = "";
  activePlanStatusCalories = null;
  populatePlannerForm(state.profile);
  syncWeightFormForDate(selectedDate);
  saveState(state);
  renderAll();
}

function renderAll() {
  const entries = getEntriesForDate(selectedDate);
  sampleDataBannerEl.hidden = !state.isSampleData;
  renderSummary(entries);
  renderPlannerResult();
  renderPlanStatusNote();
  renderCategorySummary(entries);
  renderEntries(entries);
  renderCalendarSection();
  renderWeightSection();
  renderInlineError(formErrorEl, activeEntryErrorKey);
  renderInlineError(goalErrorEl, activeGoalErrorKey);
  renderInlineError(plannerErrorEl, activePlannerErrorKey);
  renderInlineError(weightErrorEl, activeWeightErrorKey);
}

function applyLanguage(langCode, persist = true) {
  currentLanguage = persist
    ? I18n.saveLanguage(langCode)
    : I18n.normalizeLanguage(langCode) || I18n.DEFAULT_LANGUAGE;
  languageSelect.value = currentLanguage;
  I18n.applyDomTranslations(currentLanguage, document);
  renderAll();
}

for (const btn of tabButtons) {
  btn.addEventListener("click", () => {
    setActiveTab(btn.dataset.tabTarget);
    if (typeof window.scrollTo === "function") {
      window.scrollTo({ top: 0 });
    }
  });
}

languageSelect.addEventListener("change", () => {
  applyLanguage(languageSelect.value, true);
});

function selectDate(nextDate) {
  selectedDate = nextDate;
  calendarMonthKey = nextDate.slice(0, 7);
  selectedCalendarDate = nextDate;
  datePicker.value = selectedDate;
  setEntryError("");
  syncWeightFormForDate(selectedDate);
  renderAll();
}

prevDayBtn.addEventListener("click", () => {
  selectDate(shiftISODate(selectedDate, -1));
});

nextDayBtn.addEventListener("click", () => {
  selectDate(shiftISODate(selectedDate, 1));
});

datePicker.addEventListener("change", () => {
  if (!datePicker.value) {
    datePicker.value = selectedDate;
    return;
  }
  selectDate(datePicker.value);
});

todayBtn.addEventListener("click", () => {
  selectDate(getTodayISO());
});

goalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const parsedGoal = Number.parseInt(goalInput.value, 10);
  if (!Number.isInteger(parsedGoal) || parsedGoal < 200 || parsedGoal > 10000) {
    setGoalError("errorGoalRange");
    goalInput.focus();
    return;
  }
  setGoalError("");
  activePlanStatusCalories = null;
  state.goal = parsedGoal;
  state.goalByDate[selectedDate] = parsedGoal;
  state.goalByDate[getTodayISO()] = parsedGoal;
  state.plannedGoalType = "";
  saveState(state);
  renderPlanStatusNote();
  renderSummary(getEntriesForDate(selectedDate));
  renderCalendarSection();
});

plannerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  applyCaloriePlan(readPlannerInputs(), true, true);
});

for (const selector of [planSexSelect, planActivitySelect, planGoalSelect]) {
  selector.addEventListener("change", () => {
    const candidate = readPlannerInputs();
    if (Planner.validateProfile(candidate) === "") {
      applyCaloriePlan(candidate, false, true);
    }
  });
}

entryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = foodNameInput.value.trim();
  const calories = Number.parseInt(foodCaloriesInput.value, 10);
  const category = foodCategorySelect.value;

  if (!name) {
    setEntryError("errorFoodNameRequired");
    foodNameInput.focus();
    return;
  }
  if (!Number.isInteger(calories) || calories < 1 || calories > 5000) {
    setEntryError("errorCaloriesRange");
    foodCaloriesInput.focus();
    return;
  }
  if (!CATEGORIES.includes(category)) {
    setEntryError("errorCategoryInvalid");
    return;
  }

  setEntryError("");
  if (!Object.prototype.hasOwnProperty.call(state.goalByDate, selectedDate)) {
    state.goalByDate[selectedDate] = state.goal;
  }
  const currentEntries = getEntriesForDate(selectedDate);
  state.entriesByDate[selectedDate] = [
    ...currentEntries,
    {
      id: createEntryId(),
      name,
      calories,
      category,
      createdAt: new Date().toISOString(),
    },
  ];
  saveState(state);

  foodNameInput.value = "";
  foodCaloriesInput.value = "";
  foodNameInput.focus();
  renderAll();
});

entriesListEl.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-entry-id]");
  if (!button) return;

  const entryId = button.dataset.entryId;
  const remaining = getEntriesForDate(selectedDate).filter((entry) => entry.id !== entryId);

  if (remaining.length === 0) {
    delete state.entriesByDate[selectedDate];
  } else {
    state.entriesByDate[selectedDate] = remaining;
  }

  saveState(state);
  renderAll();
});

clearDayBtn.addEventListener("click", () => {
  if (!window.confirm(t("confirmClearDay", { date: selectedDate }))) {
    return;
  }
  delete state.entriesByDate[selectedDate];
  saveState(state);
  renderAll();
});

weightRangeSelect.addEventListener("change", () => {
  renderWeightSection();
});

weightDateInput.addEventListener("change", () => {
  if (!WeightTracker.isValidISODate(weightDateInput.value)) {
    return;
  }
  setWeightError("");
  syncWeightFormForDate(weightDateInput.value);
});

weightForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const dateStr = weightDateInput.value;
  const rawWeight = parseNumericField(weightInput);
  const errorKey = WeightTracker.validateWeightEntry(dateStr, rawWeight);

  if (errorKey) {
    setWeightError(errorKey);
    if (errorKey === "errorWeightDateInvalid") weightDateInput.focus();
    else weightInput.focus();
    return;
  }

  setWeightError("");
  const rounded = WeightTracker.round1(rawWeight);
  state.weightsByDate[dateStr] = rounded;
  saveState(state);

  const sorted = WeightTracker.getSortedWeightEntries(state.weightsByDate);
  const visible = WeightTracker.filterWeightEntriesByRange(
    sorted,
    weightRangeSelect.value || "30d",
    getTodayISO()
  );
  if (!visible.some((entry) => entry.date === dateStr)) {
    weightRangeSelect.value = "all";
  }

  weightInput.value = rounded.toFixed(1);
  renderWeightSection();
});

weightListEl.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-weight-date]");
  if (!button) return;

  const dateKey = button.dataset.weightDate;
  delete state.weightsByDate[dateKey];
  saveState(state);
  if (weightDateInput.value === dateKey) {
    weightInput.value = "";
  }
  renderWeightSection();
});

prevMonthBtn.addEventListener("click", () => {
  calendarMonthKey = Calendar.shiftMonthKey(calendarMonthKey, -1);
  renderCalendarSection();
});

nextMonthBtn.addEventListener("click", () => {
  calendarMonthKey = Calendar.shiftMonthKey(calendarMonthKey, 1);
  renderCalendarSection();
});

calendarThisMonthBtn.addEventListener("click", () => {
  const todayISO = getTodayISO();
  calendarMonthKey = todayISO.slice(0, 7);
  selectedCalendarDate = todayISO;
  renderCalendarSection();
});

calendarGridEl.addEventListener("click", (event) => {
  const cell = event.target.closest("button[data-calendar-date]");
  if (!cell) return;
  selectedCalendarDate = cell.dataset.calendarDate;
  renderCalendarSection();
});

calendarOpenDayBtn.addEventListener("click", () => {
  selectDate(selectedCalendarDate);
  setActiveTab("today");
  if (typeof window.scrollTo === "function") {
    window.scrollTo({ top: 0 });
  }
});

clearSampleBtn.addEventListener("click", () => {
  clearAllData();
});

loadSampleBtn.addEventListener("click", () => {
  const hasExistingData =
    Object.keys(state.entriesByDate).length > 0 ||
    Object.keys(state.weightsByDate).length > 0 ||
    Boolean(state.profile);
  if (hasExistingData && !window.confirm(t("confirmLoadSampleData"))) {
    return;
  }
  loadSampleDataset();
});

clearAllBtn.addEventListener("click", () => {
  if (!window.confirm(t("confirmClearAllData"))) {
    return;
  }
  clearAllData();
});

populateLanguageSelector();
populatePlannerForm(state.profile);
datePicker.value = selectedDate;
syncWeightFormForDate(selectedDate);
setActiveTab("today");
applyLanguage(currentLanguage, false);

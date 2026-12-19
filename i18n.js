(function (root) {
  const LANG_STORAGE_KEY = "calorieTrackerLanguage.v1";
  const DEFAULT_LANGUAGE = "en";

  const LANGUAGES = [
    { code: "en", label: "English" },
    { code: "zh-CN", label: "简体中文" },
  ];

  const TRANSLATIONS = {
    en: {
      pageTitle: "Daily Calorie Tracker",
      appTitle: "Daily Calorie Tracker",
      appSubtitle: "Log your meals and keep track of your daily calorie goal.",
      languageLabel: "Language",
      dateLabel: "Date",
      todayButton: "Today",
      summarySectionAria: "Daily calorie summary",
      consumedLabel: "Consumed",
      dailyGoalLabel: "Daily Goal",
      remainingLabel: "Remaining",
      overGoalLabel: "Over Goal",
      unitKcal: "kcal",
      progressBarAria: "Daily calorie progress",
      progressWithinGoal: "{percent}% of your daily goal",
      progressOverGoal: "{percent}% of your daily goal ({over} kcal over)",
      goalInputLabel: "Daily Goal (kcal)",
      updateGoalButton: "Update Goal",
      logMealSectionAria: "Log a meal",
      logMealHeading: "Log Food or Meal",
      foodNameLabel: "Food / Meal",
      foodNamePlaceholder: "e.g., Oatmeal with banana",
      caloriesLabel: "Calories (kcal)",
      caloriesPlaceholder: "e.g., 350",
      mealCategoryLabel: "Meal",
      addEntryButton: "Add Entry",
      categoryBreakfast: "Breakfast",
      categoryLunch: "Lunch",
      categoryDinner: "Dinner",
      categorySnack: "Snack",
      categorySectionAria: "Calories by meal category",
      categoryHeading: "By Meal Category",
      entriesSectionAria: "Logged entries",
      entriesHeading: "Logged Entries",
      clearDayButton: "Clear Day",
      emptyState: "No foods logged for this date yet. Add your first meal above!",
      deleteButton: "Delete",
      deleteEntryAria: "Delete {name}",
      confirmClearDay: "Clear all entries for {date}?",
      errorFoodNameRequired: "Please enter a food or meal name.",
      errorCaloriesRange: "Please enter calories between 1 and 5000 kcal.",
      errorCategoryInvalid: "Please choose a valid meal category.",
      errorGoalRange: "Please enter a daily goal between 200 and 10000 kcal.",
      plannerSectionAria: "Daily calorie intake planner",
      plannerHeading: "Smart Calorie Planner",
      plannerDescription:
        "Enter your physical details and goal to automatically plan your daily calorie limit.",
      sexLabel: "Sex",
      sexMale: "Male",
      sexFemale: "Female",
      ageLabel: "Age (years)",
      agePlaceholder: "e.g., 28",
      heightLabel: "Height (cm)",
      heightPlaceholder: "e.g., 170",
      weightLabel: "Weight (kg)",
      weightPlaceholder: "e.g., 65",
      activityLabel: "Activity Level",
      activitySedentary: "Sedentary (little or no exercise)",
      activityLight: "Lightly active (1–3 days/week)",
      activityModerate: "Moderately active (3–5 days/week)",
      activityActive: "Very active (6–7 days/week)",
      activityExtra: "Extra active (intense daily training)",
      planGoalLabel: "Fitness Goal",
      planGoalLoseFast: "Weight Loss (-500 kcal/day)",
      planGoalLoseMild: "Gentle Fat Loss (-300 kcal/day)",
      planGoalMaintain: "Maintain Weight (0 kcal/day)",
      planGoalGainMild: "Lean Muscle Gain (+250 kcal/day)",
      planGoalGainFast: "Muscle Gain (+450 kcal/day)",
      calculatePlanButton: "Plan & Apply Daily Limit",
      planBmrLabel: "BMR (Basal Metabolic Rate)",
      planTdeeLabel: "Maintenance (TDEE)",
      planTargetLabel: "Recommended Limit",
      planAppliedBadge: "Auto-planned: {goal}",
      planDeltaDeficit: "{goal}: {offset} kcal/day below maintenance",
      planDeltaSurplus: "{goal}: +{offset} kcal/day above maintenance",
      planDeltaMaintain: "{goal}: matched to your maintenance calories",
      planSafetyNote: "Note: Adjusted to the recommended minimum safe intake ({floor} kcal/day).",
      planFormulaDisclaimer:
        "Estimated with the Mifflin-St Jeor equation for general guidance.",
      planGoalNameLoseFast: "Weight Loss",
      planGoalNameLoseMild: "Gentle Fat Loss",
      planGoalNameMaintain: "Maintain Weight",
      planGoalNameGainMild: "Lean Muscle Gain",
      planGoalNameGainFast: "Muscle Gain",
      errorPlanProfileInvalid: "Please fill in all physical condition fields.",
      errorPlanSexInvalid: "Please choose a valid sex.",
      errorPlanAgeRange: "Please enter an age between 15 and 100 years.",
      errorPlanHeightRange: "Please enter a height between 100 and 250 cm.",
      errorPlanWeightRange: "Please enter a weight between 30 and 250 kg.",
      errorPlanActivityInvalid: "Please choose a valid activity level.",
      errorPlanGoalInvalid: "Please choose a valid fitness goal.",
      weightSectionAria: "Daily weight tracker",
      weightHeading: "Daily Weight Tracker",
      weightRangeLabel: "Range",
      weightRange7d: "Last 7 days",
      weightRange30d: "Last 30 days",
      weightRangeAll: "All time",
      weightLatestLabel: "Latest Weight",
      weightChangeLabel: "Period Change",
      weightAverageLabel: "Period Average",
      unitKg: "kg",
      weightDateLabel: "Date",
      weightInputLabel: "Weight (kg)",
      weightPlaceholder: "e.g., 68.5",
      saveWeightButton: "Save Weight",
      weightChartAria: "Weight trend chart",
      weightChartEmpty: "Log your first daily weight above to see your trend chart.",
      weightChartSingleHint: "Log at least 2 days to connect a trend line.",
      weightChartTip: "Click any point on the chart to load that date into the form.",
      weightHistoryHeading: "Weight Log",
      deleteWeightAria: "Delete weight entry for {date}",
      errorWeightDateInvalid: "Please choose a valid date.",
      errorWeightRange: "Please enter a weight between 30 and 250 kg.",
      navAriaLabel: "Main navigation",
      tabToday: "Today",
      tabWeight: "Weight",
      tabPlan: "Plan",
      prevDayAria: "Previous day",
      nextDayAria: "Next day",
      goalOverrideHeading: "Custom Daily Goal",
      planAppliedStatus: "Applied {calories} kcal/day to Today's goal.",
      tabCalendar: "Calendar",
      calendarSectionAria: "Daily nutrition intake calendar",
      calendarHeading: "Intake Calendar",
      prevMonthAria: "Previous month",
      nextMonthAria: "Next month",
      thisMonthButton: "This Month",
      calendarDaysLoggedLabel: "Days Logged",
      calendarOnTargetLabel: "On Target",
      calendarDailyAvgLabel: "Daily Average",
      calendarStreakLabel: "Current Streak",
      calendarStreakValue: "{days} days",
      calendarStatusWithin: "Within goal",
      calendarStatusOver: "Over goal",
      calendarStatusEmpty: "No log",
      weekdaySun: "Sun",
      weekdayMon: "Mon",
      weekdayTue: "Tue",
      weekdayWed: "Wed",
      weekdayThu: "Thu",
      weekdayFri: "Fri",
      weekdaySat: "Sat",
      calendarDayEmptyAria: "{date}: no meals logged",
      calendarDayLoggedAria: "{date}: {consumed} kcal of {goal} kcal goal ({status})",
      calendarDetailHeading: "Day Details",
      calendarDetailEmpty: "No meals logged on {date}.",
      calendarDetailSummary: "{consumed} / {goal} kcal ({count} entries)",
      calendarOpenDayButton: "Open in Today",
      sampleBannerText: "Showing 21-day sample data",
      clearSampleButton: "Clear Sample",
      demoDataHeading: "Demo & Data Management",
      demoDataDescription:
        "Load 21 days of realistic sample meals, weights, and goals to explore the charts and calendar, or clear everything to start fresh.",
      loadSampleButton: "Load Sample Data",
      clearAllDataButton: "Clear All Data",
      confirmClearAllData: "Clear all meals, weights, and profile settings?",
      confirmLoadSampleData: "Replace current data with 21 days of sample test data?",
    },
    "zh-CN": {
      pageTitle: "每日热量记录",
      appTitle: "每日热量记录",
      appSubtitle: "记录每日饮食，轻松掌握热量目标。",
      languageLabel: "语言",
      dateLabel: "日期",
      todayButton: "今天",
      summarySectionAria: "每日热量汇总",
      consumedLabel: "已摄入",
      dailyGoalLabel: "每日目标",
      remainingLabel: "剩余",
      overGoalLabel: "超出目标",
      unitKcal: "千卡",
      progressBarAria: "每日热量进度",
      progressWithinGoal: "已完成每日目标的 {percent}%",
      progressOverGoal: "已达每日目标的 {percent}%（超出 {over} 千卡）",
      goalInputLabel: "每日目标（千卡）",
      updateGoalButton: "更新目标",
      logMealSectionAria: "记录饮食",
      logMealHeading: "记录食物或餐食",
      foodNameLabel: "食物 / 餐食",
      foodNamePlaceholder: "例如：燕麦配香蕉",
      caloriesLabel: "热量（千卡）",
      caloriesPlaceholder: "例如：350",
      mealCategoryLabel: "餐别",
      addEntryButton: "添加记录",
      categoryBreakfast: "早餐",
      categoryLunch: "午餐",
      categoryDinner: "晚餐",
      categorySnack: "加餐",
      categorySectionAria: "按餐别统计热量",
      categoryHeading: "按餐别统计",
      entriesSectionAria: "已记录的饮食",
      entriesHeading: "已记录饮食",
      clearDayButton: "清空当日",
      emptyState: "该日期暂无饮食记录，请在上方添加你的第一条记录！",
      deleteButton: "删除",
      deleteEntryAria: "删除 {name}",
      confirmClearDay: "确定要清空 {date} 的所有记录吗？",
      errorFoodNameRequired: "请输入食物或餐食名称。",
      errorCaloriesRange: "请输入 1 到 5000 千卡之间的热量值。",
      errorCategoryInvalid: "请选择有效的餐别。",
      errorGoalRange: "请输入 200 到 10000 千卡之间的每日目标。",
      plannerSectionAria: "每日热量摄入规划",
      plannerHeading: "智能热量规划",
      plannerDescription: "输入你的身体数据与目标，自动为你规划每日热量摄入上限。",
      sexLabel: "性别",
      sexMale: "男",
      sexFemale: "女",
      ageLabel: "年龄（岁）",
      agePlaceholder: "例如：28",
      heightLabel: "身高（厘米）",
      heightPlaceholder: "例如：170",
      weightLabel: "体重（公斤）",
      weightPlaceholder: "例如：65",
      activityLabel: "日常活动水平",
      activitySedentary: "久坐（几乎不运动）",
      activityLight: "轻度活动（每周运动 1–3 天）",
      activityModerate: "中度活动（每周运动 3–5 天）",
      activityActive: "高度活动（每周运动 6–7 天）",
      activityExtra: "极高活动（高强度训练或体力工作）",
      planGoalLabel: "健身目标",
      planGoalLoseFast: "减脂（每日 -500 千卡）",
      planGoalLoseMild: "温和减脂（每日 -300 千卡）",
      planGoalMaintain: "维持体重（每日 +0 千卡）",
      planGoalGainMild: "精瘦增肌（每日 +250 千卡）",
      planGoalGainFast: "快速增肌（每日 +450 千卡）",
      calculatePlanButton: "计算并应用每日上限",
      planBmrLabel: "基础代谢率 (BMR)",
      planTdeeLabel: "维持热量 (TDEE)",
      planTargetLabel: "建议每日上限",
      planAppliedBadge: "已自动规划：{goal}",
      planDeltaDeficit: "{goal}：相比维持热量每日减少 {offset} 千卡",
      planDeltaSurplus: "{goal}：相比维持热量每日增加 {offset} 千卡",
      planDeltaMaintain: "{goal}：与每日维持热量持平",
      planSafetyNote: "提示：已为你调整至建议最低安全摄入量（{floor} 千卡/天）。",
      planFormulaDisclaimer: "基于 Mifflin-St Jeor 公式估算，仅供参考。",
      planGoalNameLoseFast: "减脂",
      planGoalNameLoseMild: "温和减脂",
      planGoalNameMaintain: "维持体重",
      planGoalNameGainMild: "精瘦增肌",
      planGoalNameGainFast: "快速增肌",
      errorPlanProfileInvalid: "请填写完整的身体条件信息。",
      errorPlanSexInvalid: "请选择有效的性别。",
      errorPlanAgeRange: "请输入 15 到 100 岁之间的年龄。",
      errorPlanHeightRange: "请输入 100 到 250 厘米之间的身高。",
      errorPlanWeightRange: "请输入 30 到 250 公斤之间的体重。",
      errorPlanActivityInvalid: "请选择有效的日常活动水平。",
      errorPlanGoalInvalid: "请选择有效的健身目标。",
      weightSectionAria: "每日体重记录",
      weightHeading: "每日体重记录",
      weightRangeLabel: "时间范围",
      weightRange7d: "近 7 天",
      weightRange30d: "近 30 天",
      weightRangeAll: "全部记录",
      weightLatestLabel: "最新体重",
      weightChangeLabel: "区间变化",
      weightAverageLabel: "区间均值",
      unitKg: "公斤",
      weightDateLabel: "日期",
      weightInputLabel: "体重（公斤）",
      weightPlaceholder: "例如：68.5",
      saveWeightButton: "记录体重",
      weightChartAria: "体重变化趋势图",
      weightChartEmpty: "在上方记录你的第一条体重数据，即可查看变化趋势图。",
      weightChartSingleHint: "再记录至少 1 天即可连成趋势折线。",
      weightChartTip: "点击图表上的任意数据点，即可将该日期载入上方表单进行修改。",
      weightHistoryHeading: "体重记录明细",
      deleteWeightAria: "删除 {date} 的体重记录",
      errorWeightDateInvalid: "请选择有效的日期。",
      errorWeightRange: "请输入 30 到 250 公斤之间的体重。",
      navAriaLabel: "主导航",
      tabToday: "今日",
      tabWeight: "体重",
      tabPlan: "规划",
      prevDayAria: "前一天",
      nextDayAria: "后一天",
      goalOverrideHeading: "自定义每日目标",
      planAppliedStatus: "已将每日上限设为 {calories} 千卡。",
      tabCalendar: "日历",
      calendarSectionAria: "每日营养摄入日历",
      calendarHeading: "摄入日历",
      prevMonthAria: "上个月",
      nextMonthAria: "下个月",
      thisMonthButton: "本月",
      calendarDaysLoggedLabel: "记录天数",
      calendarOnTargetLabel: "达标天数",
      calendarDailyAvgLabel: "日均摄入",
      calendarStreakLabel: "连续记录",
      calendarStreakValue: "{days} 天",
      calendarStatusWithin: "未超标",
      calendarStatusOver: "已超出",
      calendarStatusEmpty: "未记录",
      weekdaySun: "日",
      weekdayMon: "一",
      weekdayTue: "二",
      weekdayWed: "三",
      weekdayThu: "四",
      weekdayFri: "五",
      weekdaySat: "六",
      calendarDayEmptyAria: "{date}：暂无记录",
      calendarDayLoggedAria: "{date}：已摄入 {consumed} 千卡，目标 {goal} 千卡（{status}）",
      calendarDetailHeading: "当日详情",
      calendarDetailEmpty: "{date} 暂无饮食记录。",
      calendarDetailSummary: "已摄入 {consumed} / {goal} 千卡（共 {count} 条）",
      calendarOpenDayButton: "在“今日”中查看/编辑",
      sampleBannerText: "当前正在展示 21 天示例测试数据",
      clearSampleButton: "清空示例",
      demoDataHeading: "示例数据与数据管理",
      demoDataDescription:
        "载入 21 天示例饮食、体重与目标数据以便体验图表与日历，或清空所有数据从头开始。",
      loadSampleButton: "载入示例数据",
      clearAllDataButton: "清空全部数据",
      confirmClearAllData: "确定要清空所有饮食记录、体重记录和身体档案吗？",
      confirmLoadSampleData: "确定要用 21 天示例测试数据替换当前数据吗？",
    },
  };

  function normalizeLanguage(rawCode) {
    if (typeof rawCode !== "string") return null;
    const normalized = rawCode.trim().toLowerCase();
    if (!normalized) return null;

    if (
      normalized === "zh" ||
      normalized === "zh-cn" ||
      normalized === "zh-sg" ||
      normalized.startsWith("zh-hans")
    ) {
      return "zh-CN";
    }
    if (normalized === "en" || normalized.startsWith("en-")) {
      return "en";
    }
    return null;
  }

  function loadSavedLanguage() {
    try {
      const saved = root.localStorage ? root.localStorage.getItem(LANG_STORAGE_KEY) : null;
      return normalizeLanguage(saved);
    } catch {
      return null;
    }
  }

  function saveLanguage(langCode) {
    const valid = normalizeLanguage(langCode) || DEFAULT_LANGUAGE;
    try {
      if (root.localStorage) {
        root.localStorage.setItem(LANG_STORAGE_KEY, valid);
      }
    } catch {
      // Ignore storage errors so language switching still works in memory.
    }
    return valid;
  }

  function detectInitialLanguage(navigatorLanguages) {
    const saved = loadSavedLanguage();
    if (saved) return saved;

    const candidates = Array.isArray(navigatorLanguages)
      ? navigatorLanguages
      : root.navigator
        ? [root.navigator.language, ...(root.navigator.languages || [])]
        : [];

    for (const candidate of candidates) {
      const matched = normalizeLanguage(candidate);
      if (matched) return matched;
    }
    return DEFAULT_LANGUAGE;
  }

  function translate(langCode, key, params = {}) {
    const lang = normalizeLanguage(langCode) || DEFAULT_LANGUAGE;
    const table = TRANSLATIONS[lang] || TRANSLATIONS[DEFAULT_LANGUAGE];
    const template =
      Object.prototype.hasOwnProperty.call(table, key)
        ? table[key]
        : TRANSLATIONS[DEFAULT_LANGUAGE][key] || key;

    return template.replace(/\{(\w+)\}/g, (match, token) =>
      Object.prototype.hasOwnProperty.call(params, token) ? String(params[token]) : match
    );
  }

  function applyDomTranslations(langCode, doc = root.document) {
    if (!doc) return;
    const lang = normalizeLanguage(langCode) || DEFAULT_LANGUAGE;

    doc.documentElement.lang = lang;
    doc.title = translate(lang, "pageTitle");

    for (const el of doc.querySelectorAll("[data-i18n]")) {
      el.textContent = translate(lang, el.dataset.i18n);
    }
    for (const el of doc.querySelectorAll("[data-i18n-placeholder]")) {
      el.placeholder = translate(lang, el.dataset.i18nPlaceholder);
    }
    for (const el of doc.querySelectorAll("[data-i18n-aria-label]")) {
      el.setAttribute("aria-label", translate(lang, el.dataset.i18nAriaLabel));
    }
  }

  root.CalorieI18n = {
    DEFAULT_LANGUAGE,
    LANGUAGES,
    TRANSLATIONS,
    normalizeLanguage,
    detectInitialLanguage,
    saveLanguage,
    translate,
    applyDomTranslations,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);

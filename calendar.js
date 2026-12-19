(function (root) {
  function isValidMonthKey(monthKey) {
    if (typeof monthKey !== "string" || !/^\d{4}-\d{2}$/.test(monthKey)) {
      return false;
    }
    const [year, month] = monthKey.split("-").map(Number);
    return year >= 1970 && year <= 9999 && month >= 1 && month <= 12;
  }

  function isValidISODate(dateStr) {
    if (typeof dateStr !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      return false;
    }
    const [year, month, day] = dateStr.split("-").map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    return (
      check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day
    );
  }

  function formatMonthKey(year, month) {
    return `${year}-${String(month).padStart(2, "0")}`;
  }

  function formatISODate(year, month, day) {
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function shiftMonthKey(monthKey, deltaMonths) {
    const [year, month] = monthKey.split("-").map(Number);
    const totalMonths = year * 12 + (month - 1) + deltaMonths;
    const nextYear = Math.floor(totalMonths / 12);
    const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
    return formatMonthKey(nextYear, nextMonth);
  }

  function shiftISODate(dateStr, deltaDays) {
    const [year, month, day] = dateStr.split("-").map(Number);
    const next = new Date(Date.UTC(year, month - 1, day + deltaDays));
    return formatISODate(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
  }

  function getDaysInMonth(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  function getFirstWeekday(year, month) {
    return new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  }

  function sanitizeGoalMap(rawMap) {
    if (!rawMap || typeof rawMap !== "object") return {};
    const clean = {};
    for (const [dateKey, rawGoal] of Object.entries(rawMap)) {
      if (
        isValidISODate(dateKey) &&
        typeof rawGoal === "number" &&
        Number.isFinite(rawGoal) &&
        rawGoal >= 200 &&
        rawGoal <= 10000
      ) {
        clean[dateKey] = Math.round(rawGoal);
      }
    }
    return clean;
  }

  function resolveDayGoal(dateKey, goalByDate, fallbackGoal) {
    if (
      goalByDate &&
      Object.prototype.hasOwnProperty.call(goalByDate, dateKey) &&
      typeof goalByDate[dateKey] === "number"
    ) {
      return goalByDate[dateKey];
    }
    return fallbackGoal;
  }

  function sumDayCalories(entries) {
    if (!Array.isArray(entries)) return 0;
    return entries.reduce((sum, item) => sum + (Number(item && item.calories) || 0), 0);
  }

  function getDayStatus(consumed, goal, entryCount) {
    if (entryCount === 0) return "empty";
    return consumed <= goal ? "within" : "over";
  }

  function formatMonthLabel(monthKey, langCode) {
    const [year, month] = monthKey.split("-").map(Number);
    try {
      const locale = langCode === "zh-CN" ? "zh-CN" : "en-US";
      return new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "long",
        timeZone: "UTC",
      }).format(new Date(Date.UTC(year, month - 1, 1)));
    } catch {
      return monthKey;
    }
  }

  function calculateLoggingStreak(entriesByDate, todayISO) {
    if (!entriesByDate || typeof entriesByDate !== "object" || !isValidISODate(todayISO)) {
      return 0;
    }
    const hasLog = (dateKey) =>
      Array.isArray(entriesByDate[dateKey]) && entriesByDate[dateKey].length > 0;

    let cursor = todayISO;
    if (!hasLog(cursor)) {
      const yesterday = shiftISODate(todayISO, -1);
      if (!hasLog(yesterday)) {
        return 0;
      }
      cursor = yesterday;
    }

    let streak = 0;
    while (hasLog(cursor)) {
      streak += 1;
      cursor = shiftISODate(cursor, -1);
    }
    return streak;
  }

  function buildMonthCalendar(monthKey, entriesByDate, goalByDate, fallbackGoal, todayISO) {
    const safeMonth = isValidMonthKey(monthKey)
      ? monthKey
      : isValidISODate(todayISO)
        ? todayISO.slice(0, 7)
        : "2026-01";
    const [year, month] = safeMonth.split("-").map(Number);
    const daysInMonth = getDaysInMonth(year, month);
    const leadingBlanks = getFirstWeekday(year, month);

    const days = [];
    let loggedDays = 0;
    let onTargetDays = 0;
    let totalCalories = 0;

    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = formatISODate(year, month, day);
      const entries =
        entriesByDate && Array.isArray(entriesByDate[date]) ? entriesByDate[date] : [];
      const entryCount = entries.length;
      const consumed = sumDayCalories(entries);
      const goal = resolveDayGoal(date, goalByDate, fallbackGoal);
      const status = getDayStatus(consumed, goal, entryCount);

      if (entryCount > 0) {
        loggedDays += 1;
        totalCalories += consumed;
        if (status === "within") {
          onTargetDays += 1;
        }
      }

      days.push({
        day,
        date,
        entryCount,
        consumed,
        goal,
        status,
        isToday: date === todayISO,
      });
    }

    const averageCalories = loggedDays > 0 ? Math.round(totalCalories / loggedDays) : null;
    const onTargetRate = loggedDays > 0 ? Math.round((onTargetDays / loggedDays) * 100) : null;
    const streak = calculateLoggingStreak(entriesByDate, todayISO);

    return {
      monthKey: safeMonth,
      leadingBlanks,
      days,
      summary: {
        daysInMonth,
        loggedDays,
        onTargetDays,
        onTargetRate,
        averageCalories,
        streak,
      },
    };
  }

  root.CalorieCalendar = {
    isValidMonthKey,
    shiftMonthKey,
    shiftISODate,
    sanitizeGoalMap,
    resolveDayGoal,
    sumDayCalories,
    getDayStatus,
    formatMonthLabel,
    calculateLoggingStreak,
    buildMonthCalendar,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);

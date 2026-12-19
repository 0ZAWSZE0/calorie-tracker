const STORAGE_KEY = "calorieTrackerData.v1";
const DEFAULT_GOAL = 2000;
const CATEGORIES = ["Breakfast", "Lunch", "Dinner", "Snack"];

const datePicker = document.getElementById("date-picker");
const todayBtn = document.getElementById("today-btn");
const consumedEl = document.getElementById("consumed-calories");
const goalEl = document.getElementById("goal-calories");
const remainingLabelEl = document.getElementById("remaining-label");
const remainingEl = document.getElementById("remaining-calories");
const progressTrack = document.getElementById("progress-track");
const progressFill = document.getElementById("progress-fill");
const progressNote = document.getElementById("progress-note");
const goalForm = document.getElementById("goal-form");
const goalInput = document.getElementById("goal-input");
const entryForm = document.getElementById("entry-form");
const foodNameInput = document.getElementById("food-name");
const foodCaloriesInput = document.getElementById("food-calories");
const foodCategorySelect = document.getElementById("food-category");
const formErrorEl = document.getElementById("form-error");
const categorySummaryEl = document.getElementById("category-summary");
const entriesListEl = document.getElementById("entries-list");
const emptyStateEl = document.getElementById("empty-state");
const clearDayBtn = document.getElementById("clear-day-btn");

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

function createEntryId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadState() {
  const fallback = { goal: DEFAULT_GOAL, entriesByDate: {} };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const goal =
      typeof parsed.goal === "number" && parsed.goal >= 200 && parsed.goal <= 10000
        ? Math.round(parsed.goal)
        : DEFAULT_GOAL;
    const entriesByDate =
      parsed.entriesByDate && typeof parsed.entriesByDate === "object"
        ? parsed.entriesByDate
        : {};
    return { goal, entriesByDate };
  } catch {
    return fallback;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors so the UI still works in memory.
  }
}

let state = loadState();
let selectedDate = getTodayISO();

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

function showFormError(message) {
  if (!message) {
    formErrorEl.hidden = true;
    formErrorEl.textContent = "";
    return;
  }
  formErrorEl.textContent = message;
  formErrorEl.hidden = false;
}

function renderSummary(entries) {
  const consumed = sumCalories(entries);
  const diff = state.goal - consumed;
  const isOver = diff < 0;
  const rawPercent = state.goal > 0 ? Math.round((consumed / state.goal) * 100) : 0;
  const barPercent = Math.min(rawPercent, 100);

  consumedEl.textContent = String(consumed);
  goalEl.textContent = String(state.goal);
  goalInput.value = String(state.goal);

  remainingLabelEl.textContent = isOver ? "Over Goal" : "Remaining";
  remainingEl.textContent = String(Math.abs(diff));
  remainingEl.parentElement.classList.toggle("is-over", isOver);

  progressFill.style.width = `${barPercent}%`;
  progressFill.classList.toggle("is-over", isOver);
  progressFill.classList.toggle("is-near", !isOver && rawPercent >= 85);
  progressTrack.setAttribute("aria-valuenow", String(barPercent));

  progressNote.textContent = isOver
    ? `${rawPercent}% of your daily goal (${Math.abs(diff)} kcal over)`
    : `${rawPercent}% of your daily goal`;
}

function renderCategorySummary(entries) {
  const totals = sumByCategory(entries);
  categorySummaryEl.replaceChildren();

  for (const category of CATEGORIES) {
    const tile = document.createElement("div");
    tile.className = "category-tile";

    const label = document.createElement("span");
    label.textContent = category;

    const value = document.createElement("strong");
    value.textContent = `${totals[category]} kcal`;

    tile.append(label, value);
    categorySummaryEl.appendChild(tile);
  }
}

function renderEntries(entries) {
  entriesListEl.replaceChildren();
  const hasEntries = entries.length > 0;
  emptyStateEl.hidden = hasEntries;
  clearDayBtn.hidden = !hasEntries;

  for (const entry of entries) {
    const item = document.createElement("li");
    item.className = "entry-item";

    const main = document.createElement("div");
    main.className = "entry-main";

    const badge = document.createElement("span");
    badge.className = `badge badge-${entry.category.toLowerCase()}`;
    badge.textContent = entry.category;

    const name = document.createElement("span");
    name.className = "entry-name";
    name.textContent = entry.name;

    main.append(badge, name);

    const actions = document.createElement("div");
    actions.className = "entry-actions";

    const calories = document.createElement("span");
    calories.className = "entry-calories";
    calories.textContent = `${entry.calories} kcal`;

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.dataset.entryId = entry.id;
    deleteBtn.setAttribute("aria-label", `Delete ${entry.name}`);

    actions.append(calories, deleteBtn);
    item.append(main, actions);
    entriesListEl.appendChild(item);
  }
}

function renderAll() {
  const entries = getEntriesForDate(selectedDate);
  renderSummary(entries);
  renderCategorySummary(entries);
  renderEntries(entries);
}

datePicker.addEventListener("change", () => {
  if (!datePicker.value) {
    datePicker.value = selectedDate;
    return;
  }
  selectedDate = datePicker.value;
  showFormError("");
  renderAll();
});

todayBtn.addEventListener("click", () => {
  selectedDate = getTodayISO();
  datePicker.value = selectedDate;
  showFormError("");
  renderAll();
});

goalForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const parsedGoal = Number.parseInt(goalInput.value, 10);
  if (!Number.isInteger(parsedGoal) || parsedGoal < 200 || parsedGoal > 10000) {
    goalInput.value = String(state.goal);
    return;
  }
  state.goal = parsedGoal;
  saveState(state);
  renderSummary(getEntriesForDate(selectedDate));
});

entryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = foodNameInput.value.trim();
  const calories = Number.parseInt(foodCaloriesInput.value, 10);
  const category = foodCategorySelect.value;

  if (!name) {
    showFormError("Please enter a food or meal name.");
    foodNameInput.focus();
    return;
  }
  if (!Number.isInteger(calories) || calories < 1 || calories > 5000) {
    showFormError("Please enter calories between 1 and 5000 kcal.");
    foodCaloriesInput.focus();
    return;
  }
  if (!CATEGORIES.includes(category)) {
    showFormError("Please choose a valid meal category.");
    return;
  }

  showFormError("");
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
  if (!window.confirm(`Clear all entries for ${selectedDate}?`)) {
    return;
  }
  delete state.entriesByDate[selectedDate];
  saveState(state);
  renderAll();
});

datePicker.value = selectedDate;
renderAll();

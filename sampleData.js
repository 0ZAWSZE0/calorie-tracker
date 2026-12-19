(function (root) {
  function shiftISODate(dateStr, deltaDays) {
    const [year, month, day] = dateStr.split("-").map(Number);
    const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays));
    const y = shifted.getUTCFullYear();
    const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
    const d = String(shifted.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const MEAL_TEMPLATES = {
    en: {
      Breakfast: [
        { name: "Oatmeal & banana", calories: 340 },
        { name: "Two boiled eggs & toast", calories: 320 },
        { name: "Greek yogurt & berries", calories: 280 },
        { name: "Avocado egg sandwich", calories: 370 },
      ],
      Lunch: [
        { name: "Grilled chicken brown rice bowl", calories: 560 },
        { name: "Beef & broccoli rice", calories: 610 },
        { name: "Salmon poke bowl", calories: 580 },
        { name: "Turkey wrap & soup", calories: 520 },
      ],
      Dinner: [
        { name: "Baked salmon & veggies", calories: 540 },
        { name: "Tofu stir-fry & quinoa", calories: 480 },
        { name: "Shrimp pasta", calories: 590 },
        { name: "Steak & sweet potato", calories: 610 },
      ],
      Snack: [
        { name: "Apple & almonds", calories: 180 },
        { name: "Protein shake", calories: 160 },
        { name: "Latte & biscotti", calories: 210 },
        { name: "Mixed nuts", calories: 190 },
      ],
      Feast: [
        { name: "Hotpot with friends", calories: 1280 },
        { name: "Pizza night", calories: 1220 },
        { name: "BBQ dinner", calories: 1180 },
      ],
    },
    "zh-CN": {
      Breakfast: [
        { name: "燕麦牛奶配香蕉", calories: 340 },
        { name: "水煮蛋配全麦吐司", calories: 320 },
        { name: "无糖酸奶配蓝莓", calories: 280 },
        { name: "牛油果鸡蛋三明治", calories: 370 },
      ],
      Lunch: [
        { name: "香煎鸡胸肉糙米饭", calories: 560 },
        { name: "西兰花牛肉盖饭", calories: 610 },
        { name: "三文鱼波奇饭", calories: 580 },
        { name: "火鸡肉卷配蔬菜汤", calories: 520 },
      ],
      Dinner: [
        { name: "烤三文鱼配时蔬", calories: 540 },
        { name: "家常豆腐配藜麦饭", calories: 480 },
        { name: "鲜虾意面", calories: 590 },
        { name: "香煎牛排配烤红薯", calories: 610 },
      ],
      Snack: [
        { name: "苹果与巴旦木", calories: 180 },
        { name: "乳清蛋白奶昔", calories: 160 },
        { name: "拿铁配小饼干", calories: 210 },
        { name: "每日坚果", calories: 190 },
      ],
      Feast: [
        { name: "朋友聚餐火锅", calories: 1280 },
        { name: "周末披萨聚餐", calories: 1220 },
        { name: "炭火烤肉晚餐", calories: 1180 },
      ],
    },
  };

  // Offsets from todayISO (-20..0) with realistic fluctuating weight loss progress (kg).
  const WEIGHT_SERIES = [
    [-20, 70.6],
    [-19, 70.4],
    [-18, 70.5],
    [-16, 70.2],
    [-15, 70.0],
    [-13, 69.8],
    [-12, 69.9],
    [-10, 69.6],
    [-9, 69.4],
    [-7, 69.5],
    [-6, 69.2],
    [-5, 69.0],
    [-4, 69.1],
    [-3, 68.8],
    [-2, 68.6],
    [-1, 68.5],
    [0, 68.4],
  ];

  const SKIPPED_MEAL_DAYS = new Set([-14, -7]);
  const OVER_GOAL_DAYS = new Set([-16, -9, -3]);

  function buildSampleDataset(todayISO, langCode = "en") {
    const localeKey = langCode === "zh-CN" ? "zh-CN" : "en";
    const templates = MEAL_TEMPLATES[localeKey];

    const profile = {
      sex: "male",
      age: 28,
      heightCm: 175,
      weightKg: 68.4,
      activity: "moderate",
      goal: "loseFast",
    };

    const recentGoal = 2046;
    const earlierGoal = 2200;

    const entriesByDate = {};
    const goalByDate = {};

    for (let offset = -20; offset <= 0; offset += 1) {
      const dateStr = shiftISODate(todayISO, offset);
      const dayGoal = offset <= -10 ? earlierGoal : recentGoal;
      goalByDate[dateStr] = dayGoal;

      if (SKIPPED_MEAL_DAYS.has(offset)) {
        continue;
      }

      const idx = offset + 20;
      const dayEntries = [];
      const pick = (category, stepOffset = 0) => {
        const list = templates[category];
        const chosen = list[(idx + stepOffset) % list.length];
        return {
          id: `demo-${dateStr}-${category}-${stepOffset}`,
          name: chosen.name,
          calories: chosen.calories,
          category,
          createdAt: `${dateStr}T12:00:00.000Z`,
        };
      };

      dayEntries.push(pick("Breakfast", 0));
      dayEntries.push(pick("Lunch", 1));

      if (offset === 0) {
        // Leave today partially logged (~1200 kcal) so remaining progress bar & adding Dinner feel natural.
        dayEntries.push(pick("Snack", 0));
      } else if (OVER_GOAL_DAYS.has(offset)) {
        const feastList = templates.Feast;
        const feast = feastList[idx % feastList.length];
        dayEntries.push({
          id: `demo-${dateStr}-Dinner-feast`,
          name: feast.name,
          calories: feast.calories,
          category: "Dinner",
          createdAt: `${dateStr}T19:30:00.000Z`,
        });
        dayEntries.push(pick("Snack", 2));
      } else {
        dayEntries.push(pick("Dinner", 2));
        if (idx % 2 === 0) {
          dayEntries.push(pick("Snack", 1));
        }
      }

      entriesByDate[dateStr] = dayEntries;
    }

    const weightsByDate = {};
    for (const [offset, weight] of WEIGHT_SERIES) {
      weightsByDate[shiftISODate(todayISO, offset)] = weight;
    }

    return {
      goal: recentGoal,
      entriesByDate,
      goalByDate,
      weightsByDate,
      profile,
      plannedGoalType: "loseFast",
      isSampleData: true,
      clearedByUser: false,
    };
  }

  root.CalorieSampleData = {
    buildSampleDataset,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);

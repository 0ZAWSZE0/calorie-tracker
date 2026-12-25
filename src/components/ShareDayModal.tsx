import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { calculateProteinDensity, type MacroTotals } from "../lib/macros";
import type { MealEntry } from "../types/tracker";
import { SheetModal } from "./SheetModal";

interface ShareDayModalProps {
  visible: boolean;
  date: string;
  consumed: number;
  burned: number;
  goal: number;
  macros: MacroTotals;
  entries: MealEntry[];
  onClose: () => void;
}

function drawSummaryCardDataUrl(options: {
  title: string;
  date: string;
  consumed: number;
  goal: number;
  burned: number;
  macros: MacroTotals;
  topFoods: MealEntry[];
  unitKcal: string;
  netLabel: string;
  burnedLabel: string;
  proteinLabel: string;
  carbsLabel: string;
  fatLabel: string;
  topFoodsHeading: string;
}): string | null {
  if (Platform.OS !== "web" || typeof document === "undefined") return null;
  const width = 720;
  const height = options.topFoods.length > 0 ? 740 : 540;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#F4F7F5";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#1B2420";
  ctx.beginPath();
  ctx.roundRect(36, 36, width - 72, height - 72, 28);
  ctx.fill();

  ctx.fillStyle = "#6EE7B7";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(options.title.toUpperCase(), 76, 98);

  ctx.fillStyle = "#A3B5AC";
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(options.date, width - 76, 98);

  ctx.textAlign = "left";
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 84px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${options.consumed}`, 76, 206);

  ctx.fillStyle = "#A3B5AC";
  ctx.font = "600 26px system-ui, -apple-system, sans-serif";
  ctx.fillText(`/ ${options.goal} ${options.unitKcal}`, 76, 248);

  const net = options.consumed - options.burned;
  ctx.fillStyle = "#6EE7B7";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `${options.netLabel} ${net} ${options.unitKcal}  ·  ${options.burnedLabel} -${options.burned}`,
    76,
    294
  );

  const macroBoxes = [
    { label: options.proteinLabel, val: `${options.macros.proteinG} g`, color: "#60A5FA" },
    { label: options.carbsLabel, val: `${options.macros.carbsG} g`, color: "#FBBF24" },
    { label: options.fatLabel, val: `${options.macros.fatG} g`, color: "#C084FC" },
  ];
  macroBoxes.forEach((box, i) => {
    const x = 76 + i * 194;
    ctx.fillStyle = "#26332D";
    ctx.beginPath();
    ctx.roundRect(x, 338, 178, 114, 18);
    ctx.fill();
    ctx.fillStyle = box.color;
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(box.label, x + 20, 378);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(box.val, x + 20, 424);
  });

  if (options.topFoods.length > 0) {
    ctx.fillStyle = "#A3B5AC";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(options.topFoodsHeading.toUpperCase(), 76, 514);
    options.topFoods.forEach((food, idx) => {
      const y = 560 + idx * 48;
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 24px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(food.name.slice(0, 28), 76, y);
      ctx.fillStyle = "#6EE7B7";
      ctx.textAlign = "right";
      ctx.fillText(`${food.calories} ${options.unitKcal}`, width - 76, y);
    });
  }

  return canvas.toDataURL("image/png");
}

export function ShareDayModal({
  visible,
  date,
  consumed,
  burned,
  goal,
  macros,
  entries,
  onClose,
}: ShareDayModalProps) {
  const { t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [includeFoods, setIncludeFoods] = useState(true);
  const [statusText, setStatusText] = useState("");

  const topFoods = useMemo(() => {
    if (!includeFoods) return [];
    return [...entries].sort((a, b) => b.calories - a.calories).slice(0, 3);
  }, [entries, includeFoods]);

  const net = consumed - burned;
  const density = calculateProteinDensity(
    macros.hasAnyMacros ? macros.proteinG : undefined,
    consumed
  );

  const handleShareText = async () => {
    const lines = [
      `${t("appTitle")} (${date})`,
      `${consumed} / ${goal} ${t("unitKcal")} · ${t("netLabelShort")} ${net} ${t("unitKcal")}`,
    ];
    if (burned > 0) {
      lines.push(`${t("exerciseLabelShort")}: -${burned} ${t("unitKcal")}`);
    }
    if (macros.hasAnyMacros) {
      lines.push(
        t("macroSummaryLine", {
          protein: macros.proteinG,
          carbs: macros.carbsG,
          fat: macros.fatG,
        })
      );
    }
    if (topFoods.length > 0) {
      lines.push("", `${t("shareDayTopFoodsLabel")}:`);
      for (const food of topFoods) {
        lines.push(`- ${food.name}: ${food.calories} ${t("unitKcal")}`);
      }
    }

    try {
      await Share.share({ message: lines.join("\n") });
      setStatusText(t("shareDayCopiedStatus"));
    } catch {
      // User dismissed share sheet.
    }
  };

  const handleDownloadPng = () => {
    const dataUrl = drawSummaryCardDataUrl({
      title: t("appTitle"),
      date,
      consumed,
      goal,
      burned,
      macros,
      topFoods,
      unitKcal: t("unitKcal"),
      netLabel: t("netLabelShort"),
      burnedLabel: t("exerciseLabelShort"),
      proteinLabel: t("macroProteinShort"),
      carbsLabel: t("macroCarbsShort"),
      fatLabel: t("macroFatShort"),
      topFoodsHeading: t("shareDayTopFoodsLabel"),
    });
    if (!dataUrl || typeof document === "undefined") {
      setStatusText(t("shareDayWebOnlyPng"));
      return;
    }
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `calorie-summary-${date}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setStatusText(t("shareDayDownloadedStatus"));
  };

  return (
    <SheetModal
      visible={visible}
      title={t("shareDayTitle")}
      subtitle={date}
      closeLabel={t("cancelButton")}
      onClose={() => {
        setStatusText("");
        onClose();
      }}
    >
      <View style={styles.previewCard}>
        <View style={styles.previewTop}>
          <Text style={styles.previewBrand}>{t("appTitle").toUpperCase()}</Text>
          <Text style={styles.previewDate}>{date}</Text>
        </View>
        <Text style={styles.previewBig}>{consumed}</Text>
        <Text style={styles.previewGoal}>
          / {goal} {t("unitKcal")} · {t("netLabelShort")} {net} {t("unitKcal")}
        </Text>
        {density !== null ? (
          <Text style={styles.previewDensity}>
            {t("ringProteinDensity", { density })}
          </Text>
        ) : null}

        <View style={styles.previewMacros}>
          <View style={styles.previewMacroTile}>
            <Text style={[styles.previewMacroLabel, { color: "#60A5FA" }]}>
              {t("macroProteinShort")}
            </Text>
            <Text style={styles.previewMacroVal}>{macros.proteinG} g</Text>
          </View>
          <View style={styles.previewMacroTile}>
            <Text style={[styles.previewMacroLabel, { color: "#FBBF24" }]}>
              {t("macroCarbsShort")}
            </Text>
            <Text style={styles.previewMacroVal}>{macros.carbsG} g</Text>
          </View>
          <View style={styles.previewMacroTile}>
            <Text style={[styles.previewMacroLabel, { color: "#C084FC" }]}>
              {t("macroFatShort")}
            </Text>
            <Text style={styles.previewMacroVal}>{macros.fatG} g</Text>
          </View>
        </View>

        {topFoods.length > 0 ? (
          <View style={styles.previewFoods}>
            <Text style={styles.previewFoodsTitle}>{t("shareDayTopFoodsLabel")}</Text>
            {topFoods.map((item) => (
              <View key={item.id} style={styles.previewFoodRow}>
                <Text style={styles.previewFoodName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.previewFoodKcal}>
                  {item.calories} {t("unitKcal")}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: includeFoods }}
        onPress={() => setIncludeFoods((prev) => !prev)}
        style={styles.toggleRow}
      >
        <Text style={styles.toggleLabel}>{t("shareDayIncludeFoods")}</Text>
        <Ionicons
          name={includeFoods ? "checkbox" : "square-outline"}
          size={20}
          color={includeFoods ? colors.accent : colors.muted}
        />
      </Pressable>

      <View style={styles.btnRow}>
        <Pressable
          accessibilityRole="button"
          onPress={() => void handleShareText()}
          style={({ pressed }) => [
            styles.secondaryBtn,
            styles.flex1,
            pressed && styles.secondaryPressed,
          ]}
        >
          <Ionicons name="share-outline" size={16} color={colors.text} />
          <Text style={styles.secondaryText}>{t("shareDayCopyTextButton")}</Text>
        </Pressable>

        {Platform.OS === "web" ? (
          <Pressable
            accessibilityRole="button"
            onPress={handleDownloadPng}
            style={({ pressed }) => [
              styles.primaryBtn,
              styles.flex1,
              pressed && styles.primaryPressed,
            ]}
          >
            <Ionicons name="download-outline" size={16} color="#FFFFFF" />
            <Text style={styles.primaryText}>{t("shareDayDownloadPngButton")}</Text>
          </Pressable>
        ) : null}
      </View>

      {statusText ? <Text style={styles.statusText}>{statusText}</Text> : null}
    </SheetModal>
  );
}

const createStyles = ({ colors }: AppTheme) => StyleSheet.create({
  previewCard: {
    backgroundColor: "#1B2420",
    borderRadius: RADII.lg,
    padding: 16,
    gap: 6,
  },
  previewTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  previewBrand: {
    fontSize: 10,
    fontWeight: "800",
    color: "#6EE7B7",
    letterSpacing: 0.8,
  },
  previewDate: {
    fontSize: 11,
    fontWeight: "600",
    color: "#A3B5AC",
  },
  previewBig: {
    fontSize: 34,
    fontWeight: "800",
    color: "#FFFFFF",
    marginTop: 2,
  },
  previewGoal: {
    fontSize: 12,
    fontWeight: "600",
    color: "#A3B5AC",
  },
  previewDensity: {
    fontSize: 11,
    fontWeight: "700",
    color: "#6EE7B7",
  },
  previewMacros: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },
  previewMacroTile: {
    flex: 1,
    backgroundColor: "#26332D",
    borderRadius: RADII.md,
    padding: 8,
    gap: 2,
  },
  previewMacroLabel: {
    fontSize: 10,
    fontWeight: "700",
  },
  previewMacroVal: {
    fontSize: 13,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  previewFoods: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#31423A",
    gap: 4,
  },
  previewFoodsTitle: {
    fontSize: 10,
    fontWeight: "700",
    color: "#A3B5AC",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  previewFoodRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  previewFoodName: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  previewFoodKcal: {
    fontSize: 12,
    fontWeight: "700",
    color: "#6EE7B7",
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 6,
  },
  toggleLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  btnRow: {
    flexDirection: "row",
    gap: 8,
  },
  flex1: {
    flex: 1,
  },
  secondaryBtn: {
    minHeight: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  secondaryPressed: {
    backgroundColor: colors.pressedBg,
  },
  secondaryText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
  },
  primaryBtn: {
    minHeight: 42,
    borderRadius: RADII.md,
    backgroundColor: colors.accent,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  primaryPressed: {
    backgroundColor: colors.accentPressed,
  },
  primaryText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.onAccent,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.accent,
    textAlign: "center",
  },
});

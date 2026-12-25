import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import { confirmAction } from "../lib/confirm";
import { isValidISODate } from "../lib/date";
import type { TranslationKey } from "../lib/i18n";
import {
  MEASUREMENT_FIELDS,
  sanitizeMeasurementEntry,
  summarizeMeasurements,
  type MeasurementFieldKey,
} from "../lib/measurements";
import { AppCard } from "./AppCard";

const FIELD_META: Record<
  MeasurementFieldKey,
  { labelKey: TranslationKey; unit: string; shortKey: TranslationKey }
> = {
  waistCm: { labelKey: "bodyWaistLabel", unit: "cm", shortKey: "bodyWaistLabel" },
  hipCm: { labelKey: "bodyHipLabel", unit: "cm", shortKey: "bodyHipLabel" },
  chestCm: { labelKey: "bodyChestLabel", unit: "cm", shortKey: "bodyChestLabel" },
  thighCm: { labelKey: "bodyThighLabel", unit: "cm", shortKey: "bodyThighLabel" },
  armCm: { labelKey: "bodyArmLabel", unit: "cm", shortKey: "bodyArmLabel" },
  bodyFatPct: { labelKey: "bodyFatLabel", unit: "%", shortKey: "bodyFatLabel" },
};

export function MeasurementsView() {
  const { state, selectedDate, upsertMeasurement, deleteMeasurement, t } = useTracker();
  const [dateInput, setDateInput] = useState(selectedDate);
  const [values, setValues] = useState<Record<MeasurementFieldKey, string>>({
    waistCm: "",
    hipCm: "",
    chestCm: "",
    thighCm: "",
    armCm: "",
    bodyFatPct: "",
  });
  const [errorKey, setErrorKey] = useState<TranslationKey | "">("");

  useEffect(() => {
    setDateInput(selectedDate);
    const existing = state.measurementsByDate[selectedDate];
    setValues({
      waistCm: existing?.waistCm !== undefined ? String(existing.waistCm) : "",
      hipCm: existing?.hipCm !== undefined ? String(existing.hipCm) : "",
      chestCm: existing?.chestCm !== undefined ? String(existing.chestCm) : "",
      thighCm: existing?.thighCm !== undefined ? String(existing.thighCm) : "",
      armCm: existing?.armCm !== undefined ? String(existing.armCm) : "",
      bodyFatPct: existing?.bodyFatPct !== undefined ? String(existing.bodyFatPct) : "",
    });
  }, [selectedDate, state.measurementsByDate]);

  const summary = useMemo(
    () => summarizeMeasurements(state.measurementsByDate),
    [state.measurementsByDate]
  );

  const historyDates = useMemo(
    () => Object.keys(state.measurementsByDate).sort().reverse(),
    [state.measurementsByDate]
  );

  const handleSave = () => {
    const trimmedDate = dateInput.trim();
    if (!isValidISODate(trimmedDate)) {
      setErrorKey("errorWeightDateInvalid");
      return;
    }
    const raw: Record<string, number> = {};
    for (const key of MEASUREMENT_FIELDS) {
      const txt = values[key].trim();
      if (!txt) continue;
      const num = Number(txt);
      if (Number.isFinite(num)) {
        raw[key] = num;
      }
    }
    const clean = sanitizeMeasurementEntry(raw);
    if (!clean) {
      setErrorKey("bodyErrorEmpty");
      return;
    }
    setErrorKey("");
    upsertMeasurement(trimmedDate, clean);
  };

  return (
    <>
      <AppCard style={styles.card}>
        <Text style={styles.heading}>{t("bodyHeading")}</Text>
        <Text style={styles.subtitle}>{t("bodySubtitle")}</Text>

        <View style={styles.summaryGrid}>
          {summary.map((row) => {
            const meta = FIELD_META[row.key];
            const deltaText =
              row.deltaFromFirst !== null
                ? `${row.deltaFromFirst > 0 ? "+" : ""}${row.deltaFromFirst.toFixed(1)}`
                : null;
            return (
              <View key={row.key} style={styles.summaryTile}>
                <Text style={styles.tileLabel} numberOfLines={1}>
                  {t(meta.shortKey)}
                </Text>
                <Text style={styles.tileVal}>
                  {row.latest !== null ? `${row.latest.toFixed(1)} ${meta.unit}` : "--"}
                </Text>
                {deltaText ? (
                  <Text
                    style={[
                      styles.tileDelta,
                      row.deltaFromFirst !== null && row.deltaFromFirst < 0 && styles.deltaGood,
                    ]}
                  >
                    {deltaText} {meta.unit}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      </AppCard>

      <AppCard style={styles.card}>
        <Text style={styles.heading}>{t("bodySaveButton")}</Text>
        <View style={styles.field}>
          <Text style={styles.label}>{t("weightDateLabel")}</Text>
          <TextInput
            value={dateInput}
            onChangeText={(val) => {
              setDateInput(val);
              if (errorKey) setErrorKey("");
            }}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
          />
        </View>

        <View style={styles.inputGrid}>
          {MEASUREMENT_FIELDS.map((key) => {
            const meta = FIELD_META[key];
            return (
              <View key={key} style={styles.inputCol}>
                <Text style={styles.label}>{t(meta.labelKey)}</Text>
                <TextInput
                  value={values[key]}
                  onChangeText={(val) => {
                    setValues((prev) => ({ ...prev, [key]: val }));
                    if (errorKey) setErrorKey("");
                  }}
                  keyboardType="decimal-pad"
                  placeholder="--"
                  placeholderTextColor={COLORS.muted}
                  style={styles.input}
                />
              </View>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={handleSave}
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryPressed]}
        >
          <Text style={styles.primaryText}>{t("bodySaveButton")}</Text>
        </Pressable>

        {errorKey ? <Text style={styles.errorText}>{t(errorKey)}</Text> : null}
      </AppCard>

      <AppCard style={styles.card}>
        <Text style={styles.heading}>{t("bodyHistoryHeading")}</Text>
        {historyDates.length === 0 ? (
          <Text style={styles.emptyText}>{t("bodyEmptyHistory")}</Text>
        ) : (
          <View style={styles.historyList}>
            {historyDates.map((date) => {
              const entry = state.measurementsByDate[date];
              const parts: string[] = [];
              for (const key of MEASUREMENT_FIELDS) {
                const v = entry[key];
                if (typeof v === "number") {
                  parts.push(`${t(FIELD_META[key].labelKey).split(" ")[0]} ${v}`);
                }
              }
              return (
                <View key={date} style={styles.historyRow}>
                  <View style={styles.historyTextCol}>
                    <Text style={styles.historyDate}>{date}</Text>
                    <Text style={styles.historyVals} numberOfLines={2}>
                      {parts.join(" · ")}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t("bodyDeleteAria", { date })}
                    onPress={() => {
                      void (async () => {
                        const ok = await confirmAction(
                          t("confirmDeleteTitle"),
                          t("confirmDeleteItemBody", { name: date }),
                          t("deleteEntryButton"),
                          t("cancelButton")
                        );
                        if (ok) deleteMeasurement(date);
                      })();
                    }}
                    style={styles.deleteBtn}
                  >
                    <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </AppCard>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 11,
    gap: 8,
  },
  heading: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.muted,
    lineHeight: 16,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  summaryTile: {
    width: "31.5%",
    flexGrow: 1,
    minWidth: 96,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 2,
  },
  tileLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.muted,
  },
  tileVal: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.text,
  },
  tileDelta: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.muted,
  },
  deltaGood: {
    color: COLORS.accent,
  },
  field: {
    gap: 4,
  },
  inputGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  inputCol: {
    width: "48%",
    flexGrow: 1,
    gap: 4,
  },
  label: {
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
  primaryBtn: {
    minHeight: 42,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 2,
  },
  primaryPressed: {
    backgroundColor: COLORS.accentPressed,
  },
  primaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  errorText: {
    fontSize: 12,
    color: COLORS.danger,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.muted,
  },
  historyList: {
    gap: 6,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  historyTextCol: {
    flex: 1,
    gap: 2,
  },
  historyDate: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  historyVals: {
    fontSize: 11,
    color: COLORS.muted,
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
});

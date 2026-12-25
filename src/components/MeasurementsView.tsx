import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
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
import {
  cmToDisplayLength,
  displayLengthToCm,
  getLengthUnitLabel,
} from "../lib/units";
import { AppCard } from "./AppCard";
import { DatePickerModal } from "./DatePickerModal";

const FIELD_SHORT_KEYS: Record<MeasurementFieldKey, TranslationKey> = {
  waistCm: "bodyWaistShort",
  hipCm: "bodyHipShort",
  chestCm: "bodyChestShort",
  thighCm: "bodyThighShort",
  armCm: "bodyArmShort",
  bodyFatPct: "bodyFatLabel",
};

export function MeasurementsView() {
  const { state, todayISO, selectedDate, upsertMeasurement, deleteMeasurement, t } =
    useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const unitSystem = state.unitSystem;
  const lenUnit = getLengthUnitLabel(unitSystem);

  const [dateInput, setDateInput] = useState(selectedDate);
  const [pickerOpen, setPickerOpen] = useState(false);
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
  }, [selectedDate]);

  useEffect(() => {
    const existing = state.measurementsByDate[dateInput];
    const fmt = (key: MeasurementFieldKey, val: number | undefined): string => {
      if (typeof val !== "number") return "";
      return key === "bodyFatPct"
        ? String(val)
        : String(cmToDisplayLength(val, unitSystem));
    };
    setValues({
      waistCm: fmt("waistCm", existing?.waistCm),
      hipCm: fmt("hipCm", existing?.hipCm),
      chestCm: fmt("chestCm", existing?.chestCm),
      thighCm: fmt("thighCm", existing?.thighCm),
      armCm: fmt("armCm", existing?.armCm),
      bodyFatPct: fmt("bodyFatPct", existing?.bodyFatPct),
    });
  }, [dateInput, state.measurementsByDate, unitSystem]);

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
        raw[key] =
          key === "bodyFatPct" ? num : displayLengthToCm(num, unitSystem);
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
            const unit = row.key === "bodyFatPct" ? "%" : lenUnit;
            const latestDisplay =
              row.latest === null
                ? null
                : row.key === "bodyFatPct"
                  ? row.latest
                  : cmToDisplayLength(row.latest, unitSystem);
            const deltaDisplay =
              row.deltaFromFirst === null
                ? null
                : row.key === "bodyFatPct"
                  ? row.deltaFromFirst
                  : cmToDisplayLength(row.deltaFromFirst, unitSystem);
            const deltaText =
              deltaDisplay !== null
                ? `${deltaDisplay > 0 ? "+" : ""}${deltaDisplay.toFixed(1)}`
                : null;
            return (
              <View key={row.key} style={styles.summaryTile}>
                <Text style={styles.tileLabel} numberOfLines={1}>
                  {t(FIELD_SHORT_KEYS[row.key])} ({unit})
                </Text>
                <Text style={styles.tileVal}>
                  {latestDisplay !== null ? `${latestDisplay.toFixed(1)} ${unit}` : "--"}
                </Text>
                {deltaText ? (
                  <Text
                    style={[
                      styles.tileDelta,
                      deltaDisplay !== null && deltaDisplay < 0 && styles.deltaGood,
                    ]}
                  >
                    {deltaText} {unit}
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
          <Pressable
            accessibilityRole="button"
            onPress={() => setPickerOpen(true)}
            style={({ pressed }) => [styles.dateBtn, pressed && styles.dateBtnPressed]}
          >
            <Ionicons name="calendar-outline" size={16} color={colors.accent} />
            <Text style={styles.dateBtnText}>{dateInput}</Text>
          </Pressable>
        </View>

        <View style={styles.inputGrid}>
          {MEASUREMENT_FIELDS.map((key) => {
            const unit = key === "bodyFatPct" ? "%" : lenUnit;
            const fieldLabel =
              key === "bodyFatPct"
                ? t("bodyFatLabel")
                : `${t(FIELD_SHORT_KEYS[key])} (${unit})`;
            return (
              <View key={key} style={styles.inputCol}>
                <Text style={styles.label}>{fieldLabel}</Text>
                <TextInput
                  value={values[key]}
                  onChangeText={(val) => {
                    setValues((prev) => ({ ...prev, [key]: val }));
                    if (errorKey) setErrorKey("");
                  }}
                  keyboardType="decimal-pad"
                  placeholder="--"
                  placeholderTextColor={colors.muted}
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
                  const shown =
                    key === "bodyFatPct" ? `${v}%` : `${cmToDisplayLength(v, unitSystem)} ${lenUnit}`;
                  parts.push(`${t(FIELD_SHORT_KEYS[key]).split(" ")[0]} ${shown}`);
                }
              }
              return (
                <View key={date} style={styles.historyRow}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      setDateInput(date);
                      setErrorKey("");
                    }}
                    style={styles.historyTextCol}
                  >
                    <Text style={styles.historyDate}>{date}</Text>
                    <Text style={styles.historyVals} numberOfLines={2}>
                      {parts.join(" · ")}
                    </Text>
                  </Pressable>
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
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </AppCard>

      <DatePickerModal
        visible={pickerOpen}
        selectedDate={dateInput}
        maxDate={todayISO}
        title={t("weightDateLabel")}
        onSelect={(d) => {
          setDateInput(d);
          setErrorKey("");
        }}
        onClose={() => setPickerOpen(false)}
      />
    </>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    card: {
      paddingVertical: 11,
      gap: 8,
    },
    heading: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    subtitle: {
      fontSize: 12,
      color: colors.muted,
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
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      paddingVertical: 8,
      paddingHorizontal: 8,
      gap: 2,
    },
    tileLabel: {
      fontSize: 10,
      fontWeight: "600",
      color: colors.muted,
    },
    tileVal: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },
    tileDelta: {
      fontSize: 10,
      fontWeight: "700",
      color: colors.muted,
    },
    deltaGood: {
      color: colors.accent,
    },
    field: {
      gap: 4,
    },
    dateBtn: {
      minHeight: 42,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.surfaceMuted,
    },
    dateBtnPressed: {
      backgroundColor: colors.pressedBg,
    },
    dateBtnText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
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
      color: colors.muted,
    },
    input: {
      minHeight: 40,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      paddingHorizontal: 10,
      fontSize: 14,
      color: colors.text,
      backgroundColor: colors.surface,
    },
    primaryBtn: {
      minHeight: 42,
      borderRadius: RADII.md,
      backgroundColor: colors.accent,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 2,
    },
    primaryPressed: {
      backgroundColor: colors.accentPressed,
    },
    primaryText: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onAccent,
    },
    errorText: {
      fontSize: 12,
      color: colors.danger,
    },
    emptyText: {
      fontSize: 13,
      color: colors.muted,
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
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    historyTextCol: {
      flex: 1,
      gap: 2,
    },
    historyDate: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    historyVals: {
      fontSize: 11,
      color: colors.muted,
    },
    deleteBtn: {
      width: 32,
      height: 32,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
    },
  });

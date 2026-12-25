import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { formatMonthLabel } from "../lib/calendar";
import {
  formatISODate,
  getDaysInMonth,
  getFirstWeekday,
  shiftISODate,
  shiftMonthKey,
} from "../lib/date";

const WEEKDAY_KEYS = [
  "weekdaySun",
  "weekdayMon",
  "weekdayTue",
  "weekdayWed",
  "weekdayThu",
  "weekdayFri",
  "weekdaySat",
] as const;

interface DatePickerModalProps {
  visible: boolean;
  selectedDate: string;
  maxDate: string;
  title?: string;
  onSelect: (dateISO: string) => void;
  onClose: () => void;
}

export function DatePickerModal({
  visible,
  selectedDate,
  maxDate,
  title,
  onSelect,
  onClose,
}: DatePickerModalProps) {
  const { language, t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [monthKey, setMonthKey] = useState(() => selectedDate.slice(0, 7));

  useEffect(() => {
    if (visible) {
      setMonthKey(selectedDate.slice(0, 7));
    }
  }, [visible, selectedDate]);

  const maxMonthKey = maxDate.slice(0, 7);
  const isAtMaxMonth = monthKey >= maxMonthKey;
  const yesterdayISO = shiftISODate(maxDate, -1);

  const cells = useMemo(() => {
    const [year, month] = monthKey.split("-").map(Number);
    const daysInMonth = getDaysInMonth(year, month);
    const leadingBlanks = getFirstWeekday(year, month);
    const result: Array<{ type: "blank"; key: string } | { type: "day"; key: string; day: number; date: string }> = [];
    for (let i = 0; i < leadingBlanks; i += 1) {
      result.push({ type: "blank", key: `b-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const date = formatISODate(year, month, d);
      result.push({ type: "day", key: date, day: d, date });
    }
    return result;
  }, [monthKey]);

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessible={false}
        />
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>{title ?? t("dateLabel")}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("cancelButton")}
              onPress={onClose}
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={18} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.quickRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onSelect(maxDate);
                onClose();
              }}
              style={({ pressed }) => [
                styles.quickPill,
                selectedDate === maxDate && styles.quickPillActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.quickText,
                  selectedDate === maxDate && styles.quickTextActive,
                ]}
              >
                {t("todayButton")}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onSelect(yesterdayISO);
                onClose();
              }}
              style={({ pressed }) => [
                styles.quickPill,
                selectedDate === yesterdayISO && styles.quickPillActive,
                pressed && styles.pressed,
              ]}
            >
              <Text
                style={[
                  styles.quickText,
                  selectedDate === yesterdayISO && styles.quickTextActive,
                ]}
              >
                {t("datePickerYesterday")}
              </Text>
            </Pressable>
          </View>

          <View style={styles.monthBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("prevMonthAria")}
              onPress={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
              style={({ pressed }) => [styles.navBtn, pressed && styles.pressed]}
            >
              <Text style={styles.navText}>‹</Text>
            </Pressable>
            <Text style={styles.monthLabel}>{formatMonthLabel(monthKey, language)}</Text>
            <Pressable
              accessibilityRole="button"
              disabled={isAtMaxMonth}
              accessibilityLabel={t("nextMonthAria")}
              onPress={() => {
                if (!isAtMaxMonth) setMonthKey((prev) => shiftMonthKey(prev, 1));
              }}
              style={({ pressed }) => [
                styles.navBtn,
                isAtMaxMonth && styles.disabledBtn,
                pressed && !isAtMaxMonth && styles.pressed,
              ]}
            >
              <Text style={styles.navText}>›</Text>
            </Pressable>
          </View>

          <View style={styles.weekdaysRow}>
            {WEEKDAY_KEYS.map((key) => (
              <Text key={key} style={styles.weekdayText}>
                {t(key)}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell) => {
              if (cell.type === "blank") {
                return <View key={cell.key} style={styles.cellSlot} />;
              }
              const isSelected = cell.date === selectedDate;
              const isToday = cell.date === maxDate;
              const isFuture = cell.date > maxDate;
              return (
                <View key={cell.key} style={styles.cellSlot}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isFuture}
                    onPress={() => {
                      onSelect(cell.date);
                      onClose();
                    }}
                    style={[
                      styles.dayCell,
                      isToday && styles.dayToday,
                      isSelected && styles.daySelected,
                      isFuture && styles.dayFuture,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        isToday && styles.dayNumToday,
                        isSelected && styles.dayNumSelected,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: "center",
      alignItems: "center",
      padding: 18,
    },
    card: {
      width: "100%",
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderRadius: RADII.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    headerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    title: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    quickRow: {
      flexDirection: "row",
      gap: 8,
    },
    quickPill: {
      flex: 1,
      minHeight: 34,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    quickPillActive: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accentBorder,
    },
    quickText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.text,
    },
    quickTextActive: {
      color: colors.accent,
    },
    monthBar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      padding: 4,
    },
    navBtn: {
      width: 34,
      height: 34,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      justifyContent: "center",
      alignItems: "center",
    },
    navText: {
      fontSize: 20,
      lineHeight: 22,
      fontWeight: "600",
      color: colors.text,
    },
    disabledBtn: {
      opacity: 0.35,
    },
    monthLabel: {
      flex: 1,
      textAlign: "center",
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    weekdaysRow: {
      flexDirection: "row",
    },
    weekdayText: {
      width: "14.285%",
      textAlign: "center",
      fontSize: 11,
      fontWeight: "600",
      color: colors.muted,
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
    },
    cellSlot: {
      width: "14.285%",
      padding: 2,
    },
    dayCell: {
      minHeight: 36,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    dayToday: {
      borderColor: colors.accentBorder,
    },
    daySelected: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    dayFuture: {
      opacity: 0.32,
    },
    dayNum: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
    },
    dayNumToday: {
      textDecorationLine: "underline",
    },
    dayNumSelected: {
      color: colors.onAccent,
      fontWeight: "700",
    },
    pressed: {
      backgroundColor: colors.pressedBg,
    },
  });

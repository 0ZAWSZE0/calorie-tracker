import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { isFutureISODate, shiftISODate } from "../lib/date";
import { DatePickerModal } from "./DatePickerModal";

export function DateBar() {
  const { todayISO, selectedDate, setSelectedDate, t } = useTracker();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const isAtToday = selectedDate >= todayISO;

  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => setSelectedDate(shiftISODate(selectedDate, -1))}
        accessibilityRole="button"
        accessibilityLabel={t("prevDayAria")}
        style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
      >
        <Text style={styles.iconText}>‹</Text>
      </Pressable>

      <Pressable
        onPress={() => setPickerOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t("dateLabel")}
        style={({ pressed }) => [styles.datePill, pressed && styles.pressed]}
      >
        <Text style={styles.dateText}>{selectedDate}</Text>
      </Pressable>

      <Pressable
        disabled={isAtToday}
        onPress={() => {
          const next = shiftISODate(selectedDate, 1);
          if (!isFutureISODate(next, todayISO)) {
            setSelectedDate(next);
          }
        }}
        accessibilityRole="button"
        accessibilityState={{ disabled: isAtToday }}
        accessibilityLabel={t("nextDayAria")}
        style={({ pressed }) => [
          styles.iconBtn,
          isAtToday && styles.btnDisabled,
          pressed && !isAtToday && styles.pressed,
        ]}
      >
        <Text style={[styles.iconText, isAtToday && styles.disabledText]}>›</Text>
      </Pressable>

      <Pressable
        disabled={isAtToday}
        onPress={() => setSelectedDate(todayISO)}
        accessibilityRole="button"
        accessibilityState={{ disabled: isAtToday }}
        style={({ pressed }) => [
          styles.todayBtn,
          isAtToday && styles.btnDisabled,
          pressed && !isAtToday && styles.pressed,
        ]}
      >
        <Text style={[styles.todayText, isAtToday && styles.disabledText]}>
          {t("todayButton")}
        </Text>
      </Pressable>

      <DatePickerModal
        visible={pickerOpen}
        selectedDate={selectedDate}
        maxDate={todayISO}
        title={t("dateLabel")}
        onSelect={setSelectedDate}
        onClose={() => setPickerOpen(false)}
      />
    </View>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    bar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.lg,
      padding: 6,
    },
    iconBtn: {
      width: 40,
      height: 40,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    iconText: {
      fontSize: 22,
      lineHeight: 24,
      fontWeight: "600",
      color: colors.text,
    },
    datePill: {
      flex: 1,
      minHeight: 40,
      borderRadius: RADII.md,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 8,
    },
    dateText: {
      fontSize: 15,
      fontWeight: "600",
      color: colors.text,
    },
    todayBtn: {
      minHeight: 40,
      paddingHorizontal: 12,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
    },
    todayText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.text,
    },
    pressed: {
      backgroundColor: colors.pressedBg,
    },
    btnDisabled: {
      opacity: 0.45,
    },
    disabledText: {
      color: colors.muted,
    },
  });

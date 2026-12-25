import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { COLORS, RADII } from "../constants/theme";
import { useTracker } from "../context/TrackerContext";
import {
  getTodayISO,
  isFutureISODate,
  isValidISODate,
  shiftISODate,
} from "../lib/date";

export function DateBar() {
  const { todayISO, selectedDate, setSelectedDate, t } = useTracker();
  const [modalOpen, setModalOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(selectedDate);
  const [dateError, setDateError] = useState("");
  const isAtToday = selectedDate >= todayISO;

  const openPicker = () => {
    setDraftDate(selectedDate);
    setDateError("");
    setModalOpen(true);
  };

  const applyDraftDate = () => {
    const trimmed = draftDate.trim();
    const currentTodayISO = getTodayISO();
    if (!isValidISODate(trimmed)) {
      setDateError(t("errorWeightDateInvalid"));
      return;
    }
    if (isFutureISODate(trimmed, currentTodayISO)) {
      setDateError(t("errorDateFutureNotAllowed"));
      return;
    }
    setSelectedDate(trimmed);
    setModalOpen(false);
  };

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
        onPress={openPicker}
        accessibilityRole="button"
        accessibilityLabel={t("dateLabel")}
        style={({ pressed }) => [styles.datePill, pressed && styles.pressed]}
      >
        <Text style={styles.dateText}>{selectedDate}</Text>
      </Pressable>

      <Pressable
        disabled={isAtToday}
        onPress={() => {
          const currentTodayISO = getTodayISO();
          const next = shiftISODate(selectedDate, 1);
          if (!isFutureISODate(next, currentTodayISO)) {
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
        onPress={() => setSelectedDate(getTodayISO())}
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

      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setModalOpen(false)}
            accessible={false}
          />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("dateLabel")}</Text>
            <TextInput
              value={draftDate}
              onChangeText={(val) => {
                setDraftDate(val);
                if (dateError) setDateError("");
              }}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={COLORS.muted}
              autoCapitalize="none"
              style={styles.modalInput}
            />
            {dateError ? <Text style={styles.errorText}>{dateError}</Text> : null}
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setModalOpen(false)}
                style={({ pressed }) => [styles.modalBtn, styles.cancelBtn, pressed && styles.pressed]}
              >
                <Text style={styles.cancelText}>{t("cancelButton")}</Text>
              </Pressable>
              <Pressable
                onPress={applyDraftDate}
                style={({ pressed }) => [styles.modalBtn, styles.saveBtn, pressed && styles.savePressed]}
              >
                <Text style={styles.saveText}>{t("saveChangesButton")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.lg,
    padding: 6,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  iconText: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: "600",
    color: COLORS.text,
  },
  datePill: {
    flex: 1,
    minHeight: 40,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  dateText: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.text,
  },
  todayBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  todayText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.text,
  },
  pressed: {
    backgroundColor: "#E5ECE8",
  },
  btnDisabled: {
    opacity: 0.45,
  },
  disabledText: {
    color: COLORS.muted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(27, 36, 32, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
  },
  modalInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    fontSize: 16,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceMuted,
  },
  errorText: {
    fontSize: 13,
    color: COLORS.danger,
  },
  modalActions: {
    flexDirection: "row",
    gap: 8,
    justifyContent: "flex-end",
  },
  modalBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    justifyContent: "center",
    alignItems: "center",
  },
  cancelBtn: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  saveBtn: {
    backgroundColor: COLORS.accent,
  },
  savePressed: {
    backgroundColor: COLORS.accentPressed,
  },
  saveText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#FFFFFF",
  },
});

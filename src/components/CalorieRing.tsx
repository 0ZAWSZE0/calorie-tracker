import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import type { AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";

interface CalorieRingProps {
  remainingKcal: number;
  percentRaw: number;
  isOver: boolean;
  isOverMajor?: boolean;
  label: string;
  unit: string;
  size?: number;
  strokeWidth?: number;
  colorOverride?: string;
}

export function CalorieRing({
  remainingKcal,
  percentRaw,
  isOver,
  isOverMajor = true,
  label,
  unit,
  size = 124,
  strokeWidth = 11,
  colorOverride,
}: CalorieRingProps) {
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, percentRaw / 100));
  const strokeDashoffset = circumference * (1 - progress);
  const center = size / 2;

  const ringColor =
    colorOverride ??
    (isOver
      ? isOverMajor
        ? colors.danger
        : colors.warning
      : percentRaw >= 85
        ? colors.warning
        : colors.accent);

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.trackBg}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={ringColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
      <View style={styles.centerLabel}>
        <Text style={styles.caption} numberOfLines={1}>
          {label}
        </Text>
        <Text
          style={[
            styles.value,
            isOver && !colorOverride && (isOverMajor ? styles.overValue : styles.overMinorValue),
          ]}
          numberOfLines={1}
        >
          {Math.abs(remainingKcal)}
        </Text>
        <Text style={styles.unit}>{unit}</Text>
      </View>
    </View>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    wrap: {
      position: "relative",
      justifyContent: "center",
      alignItems: "center",
    },
    centerLabel: {
      position: "absolute",
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 8,
    },
    caption: {
      fontSize: 10,
      fontWeight: "600",
      color: colors.muted,
      textTransform: "uppercase",
      letterSpacing: 0.3,
    },
    value: {
      fontSize: 22,
      fontWeight: "800",
      color: colors.text,
      lineHeight: 26,
    },
    overValue: {
      color: colors.danger,
    },
    overMinorValue: {
      color: colors.warning,
    },
    unit: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.muted,
    },
  });

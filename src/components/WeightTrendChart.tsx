import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { RADII, type AppTheme } from "../constants/theme";
import { useTheme } from "../context/ThemeContext";
import { useTracker } from "../context/TrackerContext";
import { buildChartGeometry, type ChartPoint } from "../lib/weight";
import type { WeightEntry } from "../types/tracker";

interface WeightTrendChartProps {
  entries: WeightEntry[];
  movingAverage?: WeightEntry[];
  targetWeightKg?: number | null;
  maxTargetSpread?: number;
  unit: string;
  selectedDate?: string;
  onSelectPoint?: (point: ChartPoint) => void;
}

export function WeightTrendChart({
  entries,
  movingAverage,
  targetWeightKg,
  maxTargetSpread,
  unit,
  selectedDate,
  onSelectPoint,
}: WeightTrendChartProps) {
  const { t } = useTracker();
  const { theme, colors } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [chartWidth, setChartWidth] = useState(360);
  const geometry = buildChartGeometry(entries, chartWidth, 200, {
    movingAverage,
    targetWeightKg,
    maxTargetSpread,
  });
  if (!geometry) {
    return null;
  }

  const xEnd = geometry.width - geometry.pad.right;
  const hasTrendLine = geometry.trendLinePath.length > 0;
  const hasTargetLine = geometry.targetY !== null;
  const trendColor = theme.macroColors.protein.bar;

  return (
    <View style={styles.container}>
      <View
        style={styles.chartBox}
        onLayout={(e) => {
          const measured = Math.round(e.nativeEvent.layout.width);
          if (measured >= 180 && measured !== chartWidth) {
            setChartWidth(measured);
          }
        }}
      >
        <Svg
          viewBox={`0 0 ${geometry.width} ${geometry.height}`}
          width={geometry.width}
          height={200}
        >
          <Defs>
            <LinearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor={colors.accent} stopOpacity="0.22" />
              <Stop offset="100%" stopColor={colors.accent} stopOpacity="0.0" />
            </LinearGradient>
          </Defs>

          {geometry.yTicks.map((tick) => (
            <G key={`y-${tick.value}-${tick.y}`}>
              <Line
                x1={geometry.pad.left}
                y1={tick.y}
                x2={xEnd}
                y2={tick.y}
                stroke={colors.chartGrid}
                strokeWidth={1}
              />
              <SvgText
                x={geometry.pad.left - 8}
                y={tick.y + 4}
                textAnchor="end"
                fill={colors.muted}
                fontSize={11}
              >
                {tick.value.toFixed(1)}
              </SvgText>
            </G>
          ))}

          {geometry.xLabels.map((label, idx) => (
            <SvgText
              key={`x-${label.text}-${idx}`}
              x={label.x}
              y={geometry.bottomY + 20}
              textAnchor="middle"
              fill={colors.muted}
              fontSize={11}
            >
              {label.text}
            </SvgText>
          ))}

          {geometry.areaPath ? (
            <Path d={geometry.areaPath} fill="url(#weightAreaGrad)" />
          ) : null}

          {geometry.targetY !== null ? (
            <Line
              x1={geometry.pad.left}
              y1={geometry.targetY}
              x2={xEnd}
              y2={geometry.targetY}
              stroke={colors.warning}
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />
          ) : null}

          {geometry.points.length >= 2 ? (
            <Path
              d={geometry.linePath}
              fill="none"
              stroke={colors.accent}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {hasTrendLine ? (
            <Path
              d={geometry.trendLinePath}
              fill="none"
              stroke={trendColor}
              strokeWidth={2}
              strokeOpacity={0.85}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {geometry.points.map((pt) => {
            const isSelected = pt.date === selectedDate;
            return (
              <Circle
                key={pt.date}
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? 6.5 : geometry.points.length === 1 ? 6 : 4.5}
                fill={isSelected ? colors.accent : colors.surface}
                stroke={colors.accent}
                strokeWidth={2.5}
              />
            );
          })}

          {geometry.points.length === 1 ? (
            <SvgText
              x={geometry.points[0].x}
              y={geometry.points[0].y - 12}
              textAnchor="middle"
              fill={colors.text}
              fontSize={12}
              fontWeight="700"
            >
              {`${geometry.points[0].weight.toFixed(1)} ${unit}`}
            </SvgText>
          ) : null}
        </Svg>

        {onSelectPoint
          ? geometry.points.map((pt) => (
              <Pressable
                key={`hit-${pt.date}`}
                onPress={() => onSelectPoint(pt)}
                accessibilityRole="button"
                accessibilityLabel={`${pt.date}: ${pt.weight.toFixed(1)} ${unit}`}
                style={[
                  styles.hitTarget,
                  {
                    left: pt.x - 16,
                    top: pt.y - 16,
                  },
                ]}
              />
            ))
          : null}
      </View>

      {hasTrendLine || hasTargetLine ? (
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: colors.accent }]} />
            <Text style={styles.legendText}>{t("chartLegendDaily")}</Text>
          </View>
          {hasTrendLine ? (
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: trendColor }]} />
              <Text style={styles.legendText}>{t("chartLegendTrend")}</Text>
            </View>
          ) : null}
          {hasTargetLine && typeof targetWeightKg === "number" ? (
            <View style={styles.legendItem}>
              <View style={[styles.legendDash, { borderColor: colors.warning }]} />
              <Text style={styles.legendText}>
                {t("chartLegendTarget")} ({targetWeightKg.toFixed(1)} {unit})
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = ({ colors }: AppTheme) =>
  StyleSheet.create({
    container: {
      backgroundColor: colors.surfaceMuted,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: RADII.md,
      paddingHorizontal: 6,
      paddingTop: 6,
      paddingBottom: 6,
    },
    chartBox: {
      position: "relative",
      width: "100%",
      height: 200,
    },
    hitTarget: {
      position: "absolute",
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: "transparent",
    },
    legendRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      gap: 14,
      paddingTop: 4,
      paddingBottom: 2,
    },
    legendItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
    },
    legendSwatch: {
      width: 12,
      height: 3,
      borderRadius: 2,
    },
    legendDash: {
      width: 12,
      height: 0,
      borderTopWidth: 2,
      borderStyle: "dashed",
    },
    legendText: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.muted,
    },
  });

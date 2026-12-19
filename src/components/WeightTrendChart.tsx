import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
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
import { COLORS, RADII } from "../constants/theme";
import { buildChartGeometry, type ChartPoint } from "../lib/weight";
import type { WeightEntry } from "../types/tracker";

interface WeightTrendChartProps {
  entries: WeightEntry[];
  unit: string;
  selectedDate?: string;
  onSelectPoint?: (point: ChartPoint) => void;
}

export function WeightTrendChart({
  entries,
  unit,
  selectedDate,
  onSelectPoint,
}: WeightTrendChartProps) {
  const [chartWidth, setChartWidth] = useState(360);
  const geometry = buildChartGeometry(entries, chartWidth, 200);
  if (!geometry) {
    return null;
  }

  const xEnd = geometry.width - geometry.pad.right;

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
            <Stop offset="0%" stopColor={COLORS.accent} stopOpacity="0.22" />
            <Stop offset="100%" stopColor={COLORS.accent} stopOpacity="0.0" />
          </LinearGradient>
        </Defs>

        {geometry.yTicks.map((tick) => (
          <G key={`y-${tick.value}-${tick.y}`}>
            <Line
              x1={geometry.pad.left}
              y1={tick.y}
              x2={xEnd}
              y2={tick.y}
              stroke="#E1E8E4"
              strokeWidth={1}
            />
            <SvgText
              x={geometry.pad.left - 8}
              y={tick.y + 4}
              textAnchor="end"
              fill={COLORS.muted}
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
            fill={COLORS.muted}
            fontSize={11}
          >
            {label.text}
          </SvgText>
        ))}

        {geometry.areaPath ? (
          <Path d={geometry.areaPath} fill="url(#weightAreaGrad)" />
        ) : null}

        {geometry.points.length >= 2 ? (
          <Path
            d={geometry.linePath}
            fill="none"
            stroke={COLORS.accent}
            strokeWidth={2.5}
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
              fill={isSelected ? COLORS.accent : "#FFFFFF"}
              stroke={COLORS.accent}
              strokeWidth={2.5}
            />
          );
        })}

        {geometry.points.length === 1 ? (
          <SvgText
            x={geometry.points[0].x}
            y={geometry.points[0].y - 12}
            textAnchor="middle"
            fill={COLORS.text}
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.md,
    paddingHorizontal: 6,
    paddingTop: 6,
    paddingBottom: 2,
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
});

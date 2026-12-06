import { useState, type ReactNode } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { useColors } from './theme';
import { type } from './tokens';

/* Donut: one arc per segment, round ends and a small gap between them. */

export function Donut({
  segments,
  size = 220,
  stroke = 26,
  children,
  label,
}: {
  segments: { value: number; color: string }[];
  size?: number;
  stroke?: number;
  children?: ReactNode;
  label: string;
}) {
  const colors = useColors();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const gap = segments.length > 1 ? 4 : 0;
  let offset = 0;
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.surfaceMuted}
          strokeWidth={stroke}
          fill="none"
        />
        {total > 0
          ? segments.map((segment, index) => {
              const full = (segment.value / total) * circumference;
              // Round caps reach half the stroke past each end.
              const visible =
                segments.length > 1 ? Math.max(0.1, full - gap - stroke) : full;
              const start =
                offset + (segments.length > 1 ? (gap + stroke) / 2 : 0);
              offset += full;
              return (
                <Circle
                  key={index}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  stroke={segment.color}
                  strokeWidth={stroke}
                  strokeLinecap={segments.length > 1 ? 'round' : 'butt'}
                  fill="none"
                  strokeDasharray={`${visible} ${circumference}`}
                  strokeDashoffset={-start}
                  transform={`rotate(-90 ${size / 2} ${size / 2})`}
                />
              );
            })
          : null}
      </Svg>
      {children}
    </View>
  );
}

/* Stacked bar: one rounded bar split by share. */

export function StackedBar({
  segments,
  height = 14,
}: {
  segments: { value: number; color: string }[];
  height?: number;
}) {
  const colors = useColors();
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  return (
    <View
      style={{
        flexDirection: 'row',
        height,
        gap: 3,
        borderRadius: height / 2,
        overflow: 'hidden',
        backgroundColor: total > 0 ? 'transparent' : colors.surfaceMuted,
      }}
    >
      {segments
        .filter((s) => s.value > 0)
        .map((segment, index) => (
          <View
            key={index}
            style={{
              flex: segment.value / total,
              backgroundColor: segment.color,
              borderRadius: 4,
            }}
          />
        ))}
    </View>
  );
}

/* Line chart with a soft area below, for net worth over the months. */

export function LineChart({
  points,
  height = 150,
  color,
  labels,
  label,
}: {
  points: number[];
  height?: number;
  color: string;
  labels: string[];
  label: string;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) =>
    setWidth(event.nativeEvent.layout.width);

  let line = '';
  let area = '';
  if (width > 0 && points.length > 1) {
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = max - min || Math.abs(max) || 1;
    const top = 10;
    const bottom = height - 6;
    const xy = points.map((value, i) => {
      const x = (i / (points.length - 1)) * (width - 8) + 4;
      const y = bottom - ((value - min) / span) * (bottom - top);
      return [x, y] as const;
    });
    // Smooth curve through the points (midpoint quadratic segments).
    line = `M${xy[0][0]},${xy[0][1]}`;
    for (let i = 1; i < xy.length; i++) {
      const [px, py] = xy[i - 1];
      const [x, y] = xy[i];
      const mx = (px + x) / 2;
      line += ` C${mx},${py} ${mx},${y} ${x},${y}`;
    }
    area = `${line} L${xy[xy.length - 1][0]},${height} L${xy[0][0]},${height} Z`;
  }

  return (
    <View accessible accessibilityLabel={label} style={{ gap: 8 }}>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 ? (
          <Svg width={width} height={height}>
            <Defs>
              <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity={0.35} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {area ? <Path d={area} fill="url(#area)" /> : null}
            {line ? (
              <Path
                d={line}
                stroke={colors.ink}
                strokeWidth={2.5}
                fill="none"
                strokeLinecap="round"
              />
            ) : null}
          </Svg>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {labels.map((text, i) => (
          <Text
            key={`${text}-${i}`}
            style={[type.caption, { color: colors.inkSecondary }]}
          >
            {text}
          </Text>
        ))}
      </View>
    </View>
  );
}

/* Vertical bars, for the installments still to come on a card. */

export function Bars({
  items,
  height = 110,
  color,
  highlight,
}: {
  items: { label: string; value: number; caption?: string }[];
  height?: number;
  color: string;
  highlight?: string;
}) {
  const colors = useColors();
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
      {items.map((item, index) => (
        <View
          key={`${item.label}-${index}`}
          accessible
          accessibilityLabel={`${item.label}: ${item.caption ?? item.value}`}
          style={{ flex: 1, alignItems: 'center', gap: 6 }}
        >
          {item.caption ? (
            <Text
              style={[type.caption, { color: colors.inkSecondary }]}
              numberOfLines={1}
            >
              {item.caption}
            </Text>
          ) : null}
          <View
            style={{
              width: '100%',
              height: Math.max(6, (item.value / max) * height),
              borderRadius: 10,
              backgroundColor: index === 0 && highlight ? highlight : color,
            }}
          />
          <Text style={[type.captionStrong, { color: colors.ink }]}>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

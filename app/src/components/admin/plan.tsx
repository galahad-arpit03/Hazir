import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { useState } from 'react';

import type { Boundary, Point } from '@/data/types';
import { colors, radius } from '@/theme';

export const PLAN = { width: 640, height: 460 };

const HOSTEL = colors.success;
const CAMPUS = colors.info;
/** Invented buildings and roads, so the plan reads like a map. */
const BUILDINGS = [
  [135, 130, 80, 68],
  [135, 250, 90, 60],
  [290, 110, 110, 70],
  [300, 230, 70, 90],
  [420, 210, 80, 60],
];

/**
 * A plan in metres. It stands in for a real map until the location trial, when the corners become coordinates.
 * The margin is drawn as a thick outline behind the shape, so it shows only outside it.
 */
export function Plan({ hostel, campus, active, test, onTap, label }: { hostel?: Boundary; campus?: Boundary; active: 'hostel' | 'campus'; test?: Point; onTap: (p: Point) => void; label: string }) {
  const [width, setWidth] = useState(PLAN.width);
  const tap = (e: GestureResponderEvent) => {
    const scale = PLAN.width / width;
    onTap({ x: Math.round(e.nativeEvent.locationX * scale), y: Math.round(e.nativeEvent.locationY * scale) });
  };
  const area = (b: Boundary | undefined, color: string, on: boolean) => {
    if (!b?.points.length) return null;
    const points = b.points.map((p) => `${p.x},${p.y}`).join(' ');
    return (
      <G>
        {b.points.length > 2 && (
          <>
            <Polygon points={points} fill={color} stroke={color} strokeWidth={b.margin * 2 || 1} strokeLinejoin="round" opacity={0.12} />
            <Polygon points={points} fill={color} fillOpacity={0.18} stroke={color} strokeWidth={on ? 3 : 2} strokeDasharray={on ? undefined : '6 5'} />
          </>
        )}
        {b.points.length === 2 && <Line x1={b.points[0].x} y1={b.points[0].y} x2={b.points[1].x} y2={b.points[1].y} stroke={color} strokeWidth={3} />}
        {on &&
          b.points.map((p, i) => (
            <G key={i}>
              <Circle cx={p.x} cy={p.y} r={11} fill={color} stroke={colors.surface} strokeWidth={2} />
              <SvgText fontFamily="sans-serif" x={p.x} y={p.y + 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={colors.inverse}>
                {i + 1}
              </SvgText>
            </G>
          ))}
      </G>
    );
  };
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ width: '100%', aspectRatio: PLAN.width / PLAN.height, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${PLAN.width} ${PLAN.height}`}>
        <Rect width={PLAN.width} height={PLAN.height} fill="#EEF2EC" />
        <Line x1={0} y1={415} x2={PLAN.width} y2={400} stroke={colors.surface} strokeWidth={26} />
        <Line x1={255} y1={0} x2={265} y2={410} stroke={colors.surface} strokeWidth={14} />
        {BUILDINGS.map(([x, y, w, h]) => (
          <Rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={3} fill="#D5DBD8" />
        ))}
        {area(campus, CAMPUS, active === 'campus')}
        {area(hostel, HOSTEL, active === 'hostel')}
        {test && <Circle cx={test.x} cy={test.y} r={9} fill={colors.danger} stroke={colors.surface} strokeWidth={3} />}
        <Line x1={20} y1={442} x2={120} y2={442} stroke={colors.ink} strokeWidth={3} />
        <SvgText fontFamily="sans-serif" x={128} y={447} fontSize={14} fill={colors.ink}>
          100 m
        </SvgText>
      </Svg>
      {/* On top and empty, so a tap's position is always measured from the plan itself. */}
      <View accessible accessibilityLabel={label} testID="plan" onStartShouldSetResponder={() => true} onResponderRelease={tap} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
    </View>
  );
}

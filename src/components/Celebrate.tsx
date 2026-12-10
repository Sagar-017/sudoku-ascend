import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { COL_OF, ROW_OF } from '../engine/sudoku';
import { useColors } from '../state/store';

export interface Celebration {
  id: number; // changes on every correct entry so the effect replays
  cell: number;
  units: number[][]; // rows, columns or boxes that were just completed
}

const native = Platform.OS !== 'web';

/**
 * Subtle reward for a correct number: a soft ring grows out of the cell, and
 * any row, column or box that was just completed shimmers in a wave.
 * Drawn on top of the board and ignores touches.
 */
export function CelebrateLayer({ c, size }: { c: Celebration | null; size: number }) {
  if (!c || size <= 0) return null;
  return <Burst key={c.id} c={c} size={size} />;
}

function Burst({ c, size }: { c: Celebration; size: number }) {
  const colors = useColors();
  const ring = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  const cell = (size - 4) / 9;
  const cells = Array.from(new Set(c.units.flat()));
  const dist = (i: number) => Math.abs(ROW_OF[i] - ROW_OF[c.cell]) + Math.abs(COL_OF[i] - COL_OF[c.cell]);
  const maxDist = Math.max(1, ...cells.map(dist));

  useEffect(() => {
    Animated.timing(ring, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
    if (cells.length) {
      Animated.timing(wave, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: native }).start();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const x = 2 + COL_OF[c.cell] * cell;
  const y = 2 + ROW_OF[c.cell] * cell;

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: size, height: size }}>
      {cells.map((i) => {
        // each cell lights up a little after the one before it, like a ripple
        const start = (dist(i) / maxDist) * 0.5;
        const opacity = wave.interpolate({
          inputRange: [0, start, start + 0.2, Math.min(1, start + 0.5)],
          outputRange: [0, 0, 0.45, 0],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: 2 + COL_OF[i] * cell,
              top: 2 + ROW_OF[i] * cell,
              width: cell,
              height: cell,
              backgroundColor: colors.success,
              opacity,
            }}
          />
        );
      })}
      <Animated.View
        style={{
          position: 'absolute',
          left: x,
          top: y,
          width: cell,
          height: cell,
          borderRadius: cell / 2,
          borderWidth: 2,
          borderColor: colors.success,
          opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.8, 0] }),
          transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.5] }) }],
        }}
      />
    </View>
  );
}

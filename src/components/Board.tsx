import React, { memo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BOX_OF, COL_OF, ROW_OF } from '../engine/sudoku';
import { useColors } from '../state/store';
import { CelebrateLayer, type Celebration } from './Celebrate';

interface Props {
  board: number[];
  givens: boolean[];
  notes: number[];
  selected: number | null;
  wrong: Set<number>;
  highlightSame: boolean;
  flashCell: number | null;
  celebrate?: Celebration | null;
  onSelect: (i: number) => void;
}

function BoardImpl({ board, givens, notes, selected, wrong, highlightSame, flashCell, celebrate, onSelect }: Props) {
  const c = useColors();
  const [size, setSize] = useState(0);
  const cell = size / 9;
  const selDigit = selected != null ? board[selected] : 0;

  return (
    <View
      onLayout={(e) => setSize(Math.floor(e.nativeEvent.layout.width))}
      style={{ width: '100%', aspectRatio: 1 }}
      accessibilityLabel="Sudoku board"
    >
      {size > 0 && (
        <View
          style={{
            width: size,
            height: size,
            borderRadius: 14,
            overflow: 'hidden',
            borderWidth: 2,
            borderColor: c.lineStrong,
            backgroundColor: c.surface,
            flexDirection: 'row',
            flexWrap: 'wrap',
          }}
        >
          {board.map((v, i) => {
            const isSel = i === selected;
            const isPeer =
              selected != null &&
              !isSel &&
              (ROW_OF[i] === ROW_OF[selected] || COL_OF[i] === COL_OF[selected] || BOX_OF[i] === BOX_OF[selected]);
            const isSame = highlightSame && !isSel && selDigit > 0 && v === selDigit;
            const isWrong = wrong.has(i);
            const bg = isSel
              ? c.selected
              : isWrong
                ? c.errorSoft
                : flashCell === i
                  ? c.goldSoft
                  : isSame
                    ? c.sameDigit
                    : isPeer
                      ? c.peer
                      : 'transparent';
            const r = ROW_OF[i];
            const col = COL_OF[i];
            const inner = (size - 4) / 9; // account for outer border
            return (
              <Pressable
                key={i}
                onPress={() => onSelect(i)}
                accessibilityRole="button"
                accessibilityLabel={`Row ${r + 1}, column ${col + 1}, ${v ? v : 'empty'}`}
                style={{
                  width: inner,
                  height: inner,
                  backgroundColor: bg,
                  borderRightWidth: col === 8 ? 0 : col % 3 === 2 ? 1.5 : 0.5,
                  borderBottomWidth: r === 8 ? 0 : r % 3 === 2 ? 1.5 : 0.5,
                  borderRightColor: col % 3 === 2 ? c.lineStrong : c.line,
                  borderBottomColor: r % 3 === 2 ? c.lineStrong : c.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {v ? (
                  <Text
                    style={{
                      fontSize: cell * 0.55,
                      fontWeight: givens[i] ? '600' : '400',
                      color: isWrong ? c.error : givens[i] ? c.text : c.accent,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {v}
                  </Text>
                ) : notes[i] ? (
                  <View style={{ width: '100%', height: '100%', flexDirection: 'row', flexWrap: 'wrap', padding: 1 }}>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                      <Text
                        key={d}
                        style={{
                          width: '33.33%',
                          height: '33.33%',
                          textAlign: 'center',
                          fontSize: cell * 0.22,
                          lineHeight: (inner - 2) / 3,
                          color: selDigit === d && highlightSame ? c.accent : c.textMuted,
                          fontWeight: selDigit === d && highlightSame ? '700' : '400',
                        }}
                      >
                        {notes[i] & (1 << (d - 1)) ? d : ''}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      )}
      <CelebrateLayer c={celebrate ?? null} size={size} />
    </View>
  );
}

export const Board = memo(BoardImpl);

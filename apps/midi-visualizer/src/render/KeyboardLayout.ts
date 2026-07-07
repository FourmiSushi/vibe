import type { KeyRect, KeyboardPosition, LayoutMetrics, NoteRangePreset } from "../core/types.js";

const BLACK_PATTERN = new Set([1, 3, 6, 8, 10]);

export function isBlackKey(note: number): boolean {
  return BLACK_PATTERN.has(note % 12);
}

export function rangeBounds(preset: NoteRangePreset): { min: number; max: number } {
  switch (preset) {
    case 88:
      return { min: 21, max: 108 };
    case 61:
      return { min: 36, max: 96 };
    case 49:
      return { min: 36, max: 84 };
  }
}

/** DAW ピアノロール風: 半音ごとに独立レーン（黒鍵・白鍵の重なりなし） */
export class KeyboardLayout {
  compute(
    width: number,
    height: number,
    position: KeyboardPosition,
    rangePreset: NoteRangePreset,
  ): LayoutMetrics {
    const { min: noteMin, max: noteMax } = rangeBounds(rangePreset);
    const noteCount = noteMax - noteMin + 1;
    const keyboardThickness = position === "top" ? 56 : 52;

    if (position === "top") {
      const playfield = {
        x: 0,
        y: keyboardThickness,
        width,
        height: Math.max(0, height - keyboardThickness),
      };
      const laneWidth = width / noteCount;
      const keys = buildChromaticTopKeys(noteMin, noteMax, laneWidth, keyboardThickness);
      return { keyboardThickness, playfield, keys, noteMin, noteMax };
    }

    const playfield = {
      x: 0,
      y: 0,
      width: Math.max(0, width - keyboardThickness),
      height,
    };
    const laneHeight = height / noteCount;
    const keys = buildChromaticRightKeys(
      noteMin,
      noteMax,
      laneHeight,
      keyboardThickness,
      width,
    );
    return { keyboardThickness, playfield, keys, noteMin, noteMax };
  }

  spawnPosition(layout: LayoutMetrics, position: KeyboardPosition): number {
    return position === "top" ? layout.playfield.y : layout.playfield.width;
  }

  travelLimit(layout: LayoutMetrics, position: KeyboardPosition): number {
    return position === "top"
      ? layout.playfield.y + layout.playfield.height
      : 0;
  }

  travelDistance(layout: LayoutMetrics, position: KeyboardPosition): number {
    return position === "top" ? layout.playfield.height : layout.playfield.width;
  }

  keyCenter(layout: LayoutMetrics, note: number): { x: number; y: number } | null {
    const key = layout.keys.find((k) => k.note === note);
    if (!key) return null;
    return { x: key.x + key.width / 2, y: key.y + key.height / 2 };
  }
}

function buildChromaticTopKeys(
  noteMin: number,
  noteMax: number,
  laneWidth: number,
  keyboardHeight: number,
): KeyRect[] {
  const keys: KeyRect[] = [];
  for (let note = noteMin; note <= noteMax; note++) {
    const index = note - noteMin;
    keys.push({
      note,
      x: index * laneWidth,
      y: 0,
      width: laneWidth,
      height: keyboardHeight,
      isBlack: isBlackKey(note),
    });
  }
  return keys;
}

/** 高音が上（DAW ピアノロールと同じ向き） */
function buildChromaticRightKeys(
  noteMin: number,
  noteMax: number,
  laneHeight: number,
  keyboardWidth: number,
  canvasWidth: number,
): KeyRect[] {
  const keys: KeyRect[] = [];
  const keyboardX = canvasWidth - keyboardWidth;

  for (let note = noteMin; note <= noteMax; note++) {
    const indexFromTop = noteMax - note;
    keys.push({
      note,
      x: keyboardX,
      y: indexFromTop * laneHeight,
      width: keyboardWidth,
      height: laneHeight,
      isBlack: isBlackKey(note),
    });
  }
  return keys;
}

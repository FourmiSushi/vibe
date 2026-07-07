export type KeyboardPosition = "top" | "right";

export type NoteRangePreset = 88 | 61 | 49;

export type SkinPresetId = string;

export interface AppSettings {
  bpm: number;
  scrollBeats: number;
  keyboardPosition: KeyboardPosition;
  noteRange: NoteRangePreset;
  /** 速度計算の基準距離（プレイフィールド長に対する割合） */
  timingDistanceRatio: number;
  skinPreset: SkinPresetId;
  backgroundImageDataUrl: string | null;
  backgroundOpacity: number;
  backgroundFit: "cover" | "contain" | "stretch";
  micViewMode: "wave" | "spectrum";
}

export interface MidiNoteEvent {
  type: "noteon" | "noteoff";
  note: number;
  velocity: number;
  channel: number;
  timestamp: number;
}

export interface KeyRect {
  note: number;
  x: number;
  y: number;
  width: number;
  height: number;
  isBlack: boolean;
}

export interface LayoutMetrics {
  keyboardThickness: number;
  playfield: { x: number; y: number; width: number; height: number };
  keys: KeyRect[];
  noteMin: number;
  noteMax: number;
}

export interface TravelingNote {
  id: number;
  midiNote: number;
  velocity: number;
  headPos: number;
  tailPos: number;
  released: boolean;
  active: boolean;
}

export interface RenderFrame {
  time: number;
  dt: number;
  settings: AppSettings;
  layout: LayoutMetrics;
  activeNotes: ReadonlyMap<number, number>;
  travelingNotes: readonly TravelingNote[];
  pixelsPerSecond: number;
  micWaveform: Float32Array | null;
  micSpectrum: Uint8Array | null;
}

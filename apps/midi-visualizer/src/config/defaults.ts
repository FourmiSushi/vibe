import type { AppSettings } from "../core/types.js";

export const DEFAULT_SETTINGS: AppSettings = {
  bpm: 120,
  scrollBeats: 4,
  keyboardPosition: "top",
  noteRange: 88,
  timingDistanceRatio: 1 / 3,
  skinPreset: "classic",
  backgroundImageDataUrl: null,
  backgroundOpacity: 0.45,
  backgroundFit: "cover",
  micViewMode: "wave",
};

export const TIMING_DISTANCE_OPTIONS = [
  { value: 0.25, label: "1/4" },
  { value: 1 / 3, label: "1/3" },
  { value: 0.5, label: "1/2" },
  { value: 1, label: "全面" },
] as const;

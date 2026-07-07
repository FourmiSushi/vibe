import type { AppSettings } from "./types.js";

/** BPM とスクロール拍数からノーツの移動速度を算出する */
export class TimingEngine {
  constructor(private settings: AppSettings) {}

  updateSettings(settings: AppSettings): void {
    this.settings = settings;
  }

  /** プレイフィールドの移動軸方向の長さに対する pixels/sec */
  pixelsPerSecond(travelDistance: number): number {
    const beatsPerSecond = this.settings.bpm / 60;
    const beatsToCross = Math.max(0.25, this.settings.scrollBeats);
    const ratio = Math.max(0.1, Math.min(1, this.settings.timingDistanceRatio));
    const timingDistance = travelDistance * ratio;
    const pixelsPerBeat = timingDistance / beatsToCross;
    return pixelsPerBeat * beatsPerSecond;
  }
}

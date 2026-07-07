import type { AppSettings, KeyboardPosition, LayoutMetrics } from "./types.js";
import { EventBus } from "./EventBus.js";
import { ActiveKeyTracker } from "./ActiveKeyTracker.js";
import { NotePool } from "./NotePool.js";
import { TimingEngine } from "./TimingEngine.js";
import { KeyboardLayout } from "../render/KeyboardLayout.js";

export class Simulation {
  private readonly tracker = new ActiveKeyTracker();
  private readonly notePool = new NotePool();
  private readonly keyboardLayout = new KeyboardLayout();
  private readonly timing: TimingEngine;
  private layout: LayoutMetrics | null = null;
  private canvasWidth = 0;
  private canvasHeight = 0;

  constructor(
    private settings: AppSettings,
    bus: EventBus,
  ) {
    this.timing = new TimingEngine(settings);
    bus.on("midi:note", (event) => this.handleMidi(event));
    bus.on("settings:changed", (s) => {
      this.settings = s;
      this.timing.updateSettings(s);
      this.rebuildLayout();
    });
  }

  resize(width: number, height: number): void {
    this.canvasWidth = width;
    this.canvasHeight = height;
    this.rebuildLayout();
  }

  update(dt: number): void {
    if (!this.layout) return;
    const speed = this.timing.pixelsPerSecond(
      this.keyboardLayout.travelDistance(this.layout, this.settings.keyboardPosition),
    );
    const delta = speed * dt;
    const direction = travelDirection(this.settings.keyboardPosition);

    for (const note of this.notePool.activeNotes) {
      if (!note.released) {
        note.headPos += delta * direction;
      } else {
        note.headPos += delta * direction;
        note.tailPos += delta * direction;
      }
    }

    const limit = this.keyboardLayout.travelLimit(
      this.layout,
      this.settings.keyboardPosition,
    );
    this.notePool.compact(limit, direction);
  }

  getFrame(time: number, dt: number): import("./types.js").RenderFrame {
    const layout = this.layout ?? this.emptyLayout();
    const travel = this.keyboardLayout.travelDistance(layout, this.settings.keyboardPosition);
    return {
      time,
      dt,
      settings: this.settings,
      layout,
      activeNotes: this.tracker.snapshot(),
      travelingNotes: this.notePool.activeNotes,
      pixelsPerSecond: this.timing.pixelsPerSecond(travel),
      micWaveform: null,
      micSpectrum: null,
    };
  }

  reset(): void {
    this.tracker.clear();
    this.notePool.clear();
  }

  private handleMidi(event: import("./types.js").MidiNoteEvent): void {
    if (!this.layout) return;
    const { noteMin, noteMax } = this.layout;
    if (event.note < noteMin || event.note > noteMax) return;

    const spawn = this.keyboardLayout.spawnPosition(
      this.layout,
      this.settings.keyboardPosition,
    );

    if (event.type === "noteon") {
      this.tracker.press(event.note);
      this.notePool.acquire(event.note, event.velocity, spawn);
    } else {
      this.tracker.release(event.note);
      this.notePool.releaseByNote(event.note);
    }
  }

  private rebuildLayout(): void {
    if (this.canvasWidth <= 0 || this.canvasHeight <= 0) return;
    this.layout = this.keyboardLayout.compute(
      this.canvasWidth,
      this.canvasHeight,
      this.settings.keyboardPosition,
      this.settings.noteRange,
    );
  }

  private emptyLayout(): LayoutMetrics {
    return {
      keyboardThickness: 72,
      playfield: { x: 0, y: 72, width: this.canvasWidth, height: this.canvasHeight },
      keys: [],
      noteMin: 21,
      noteMax: 108,
    };
  }
}

function travelDirection(position: KeyboardPosition): 1 | -1 {
  return position === "top" ? 1 : -1;
}

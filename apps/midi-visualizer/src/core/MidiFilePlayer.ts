import { Midi } from "@tonejs/midi";

type NoteEventType = "noteon" | "noteoff";

type Scheduled = {
  timeoutId: number;
};

export class MidiFilePlayer {
  private midi: Midi | null = null;
  private readonly scheduled: Scheduled[] = [];
  private playing = false;

  constructor(
    private readonly emit: (type: NoteEventType, note: number, velocity: number) => void,
    private readonly onEnded: () => void,
  ) {}

  get isLoaded(): boolean {
    return this.midi !== null;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  async load(arrayBuffer: ArrayBuffer): Promise<{ notes: number; duration: number }> {
    this.stop();
    this.midi = new Midi(arrayBuffer);
    let notes = 0;
    for (const track of this.midi.tracks) {
      notes += track.notes.length;
    }
    return { notes, duration: this.midi.duration };
  }

  play(): void {
    if (!this.midi || this.playing) return;
    this.playing = true;

    let latestMs = 0;
    for (const track of this.midi.tracks) {
      for (const note of track.notes) {
        const onMs = Math.max(0, Math.round(note.time * 1000));
        const offMs = Math.max(onMs + 1, Math.round((note.time + note.duration) * 1000));
        latestMs = Math.max(latestMs, offMs);

        this.scheduled.push({
          timeoutId: window.setTimeout(() => {
            this.emit("noteon", note.midi, Math.round(note.velocity * 127));
          }, onMs),
        });
        this.scheduled.push({
          timeoutId: window.setTimeout(() => {
            this.emit("noteoff", note.midi, 0);
          }, offMs),
        });
      }
    }

    this.scheduled.push({
      timeoutId: window.setTimeout(() => {
        this.playing = false;
        this.onEnded();
      }, latestMs + 10),
    });
  }

  stop(): void {
    for (const s of this.scheduled) {
      clearTimeout(s.timeoutId);
    }
    this.scheduled.length = 0;
    this.playing = false;
  }
}


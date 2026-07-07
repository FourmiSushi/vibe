type Voice = {
  osc: OscillatorNode;
  gain: GainNode;
};

export class SimpleSynth {
  private context: AudioContext | null = null;
  private enabled = false;
  private readonly voices = new Map<number, Voice>();

  get isEnabled(): boolean {
    return this.enabled;
  }

  async setEnabled(enabled: boolean): Promise<void> {
    if (enabled === this.enabled) return;
    this.enabled = enabled;
    if (enabled) {
      if (!this.context) {
        this.context = new AudioContext();
      }
      if (this.context.state === "suspended") {
        await this.context.resume();
      }
      return;
    }
    this.allNotesOff();
  }

  noteOn(midiNote: number, velocity: number): void {
    if (!this.enabled || !this.context) return;
    this.noteOff(midiNote);
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = "sawtooth";
    osc.frequency.value = midiToHz(midiNote);
    const now = this.context.currentTime;
    const amp = Math.max(0.04, Math.min(0.28, velocity / 127 / 2.8));
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.01);
    gain.gain.linearRampToValueAtTime(amp * 0.85, now + 0.08);
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start(now);
    this.voices.set(midiNote, { osc, gain });
  }

  noteOff(midiNote: number): void {
    const v = this.voices.get(midiNote);
    if (!v || !this.context) return;
    const now = this.context.currentTime;
    v.gain.gain.cancelScheduledValues(now);
    v.gain.gain.setValueAtTime(v.gain.gain.value, now);
    v.gain.gain.linearRampToValueAtTime(0, now + 0.06);
    v.osc.stop(now + 0.08);
    this.voices.delete(midiNote);
  }

  allNotesOff(): void {
    for (const note of [...this.voices.keys()]) {
      this.noteOff(note);
    }
  }
}

function midiToHz(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}


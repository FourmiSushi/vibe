import type { MidiNoteEvent } from "./types.js";
import { EventBus } from "./EventBus.js";

export class MidiInput {
  private access: MIDIAccess | null = null;
  private input: MIDIInput | null = null;

  constructor(private readonly bus: EventBus) {}

  get isSupported(): boolean {
    return typeof navigator.requestMIDIAccess === "function";
  }

  async requestAccess(): Promise<MIDIAccess> {
    if (!this.isSupported) {
      throw new Error("このブラウザは Web MIDI API に対応していません（Chrome / Edge 推奨）");
    }
    this.access = await navigator.requestMIDIAccess({ sysex: false });
    this.access.onstatechange = () => {
      if (this.input && this.input.state === "disconnected") {
        this.disconnect();
      }
    };
    return this.access;
  }

  listInputs(): MIDIInput[] {
    if (!this.access) return [];
    return [...this.access.inputs.values()];
  }

  connect(inputId: string): void {
    if (!this.access) throw new Error("先に MIDI 接続を行ってください");
    this.disconnect();
    const device = this.access.inputs.get(inputId);
    if (!device) throw new Error("MIDI デバイスが見つかりません");
    this.input = device;
    device.onmidimessage = (event) => this.handleMessage(event);
    this.bus.emit("midi:connected", { deviceName: device.name ?? "Unknown" });
  }

  disconnect(): void {
    if (this.input) {
      this.input.onmidimessage = null;
      this.input = null;
      this.bus.emit("midi:disconnected");
    }
  }

  private handleMessage(event: MIDIMessageEvent): void {
    const data = event.data;
    if (!data || data.length < 3) return;
    const status = data[0]!;
    const command = status & 0xf0;
    const channel = status & 0x0f;

    if (command === 0x90) {
      const note = data[1]!;
      const velocity = data[2]!;
      if (velocity === 0) {
        this.emitNote("noteoff", note, 0, channel);
      } else {
        this.emitNote("noteon", note, velocity, channel);
      }
    } else if (command === 0x80) {
      this.emitNote("noteoff", data[1]!, 0, channel);
    }
  }

  private emitNote(
    type: MidiNoteEvent["type"],
    note: number,
    velocity: number,
    channel: number,
  ): void {
    this.bus.emit("midi:note", {
      type,
      note,
      velocity,
      channel,
      timestamp: performance.now(),
    });
  }
}

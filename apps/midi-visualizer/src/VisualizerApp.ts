import type { AppSettings } from "./core/types.js";
import { EventBus } from "./core/EventBus.js";
import { MidiInput } from "./core/MidiInput.js";
import { MicInput } from "./core/MicInput.js";
import { MidiFilePlayer } from "./core/MidiFilePlayer.js";
import { SimpleSynth } from "./core/SimpleSynth.js";
import { Simulation } from "./core/Simulation.js";
import { DEFAULT_SETTINGS } from "./config/defaults.js";
import type { IRenderer } from "./render/IRenderer.js";

export interface AppUI {
  onConnect(handler: () => void): void;
  onMicToggle(handler: () => void): void;
  onAudioToggle(handler: () => void): void;
  onMicDeviceChange(handler: (id: string) => void): void;
  onMidiFileSelect(handler: (file: File) => void): void;
  onMidiFilePlayToggle(handler: () => void): void;
  onDeviceChange(handler: (id: string) => void): void;
  onSettingsChange(handler: (settings: AppSettings) => void): void;
  onReset(handler: () => void): void;
  applySettings(settings: AppSettings): void;
  readSettings(): AppSettings;
  populateDevices(inputs: MIDIInput[]): void;
  populateMicDevices(inputs: MediaDeviceInfo[]): void;
  selectDevice(id: string): void;
  selectMicDevice(id: string): void;
  setMicActive(active: boolean): void;
  setAudioActive(active: boolean): void;
  setMidiFileLoaded(loaded: boolean): void;
  setMidiFilePlaying(playing: boolean): void;
  setStatus(message: string): void;
}

export class VisualizerApp {
  private readonly bus = new EventBus();
  private readonly midi = new MidiInput(this.bus);
  private readonly mic = new MicInput();
  private readonly synth = new SimpleSynth();
  private readonly midiFilePlayer = new MidiFilePlayer(
    (type, note, velocity) => {
      this.bus.emit("midi:note", {
        type,
        note,
        velocity,
        channel: 15,
        timestamp: performance.now(),
      });
    },
    () => this.ui.setMidiFilePlaying(false),
  );
  private readonly simulation: Simulation;
  private settings: AppSettings;
  private preferredMicDeviceId: string | null = null;
  private rafId = 0;
  private lastTime = 0;
  private disposed = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly renderer: IRenderer,
    initialSettings: AppSettings,
    private readonly ui: AppUI,
  ) {
    this.settings = initialSettings;
    this.ui.applySettings(initialSettings);
    this.simulation = new Simulation(initialSettings, this.bus);
    this.bindUI();
    this.onResize();
    window.addEventListener("resize", this.onResize);
  }

  start(): void {
    this.lastTime = performance.now();
    const loop = (time: number) => {
      if (this.disposed) return;
      const dt = Math.min(0.05, (time - this.lastTime) / 1000);
      this.lastTime = time;
      try {
        this.simulation.update(dt);
        const frame = this.simulation.getFrame(time, dt);
        frame.micWaveform = this.mic.sample();
        frame.micSpectrum = this.mic.sampleSpectrum();
        this.renderer.render(frame);
      } catch (err) {
        console.error("描画エラー:", err);
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    this.midi.disconnect();
    void this.mic.stop();
    void this.synth.setEnabled(false);
    this.midiFilePlayer.stop();
    this.renderer.dispose();
    this.bus.clear();
  }

  get eventBus(): EventBus {
    return this.bus;
  }

  private bindUI(): void {
    this.ui.onConnect(async () => {
      try {
        await this.midi.requestAccess();
        const inputs = this.midi.listInputs();
        this.ui.populateDevices(inputs);
        this.ui.setStatus(
          inputs.length
            ? "MIDI デバイスを選択してください"
            : "MIDI 入力デバイスが見つかりません",
        );
        if (inputs.length === 1) {
          this.ui.selectDevice(inputs[0]!.id);
          this.midi.connect(inputs[0]!.id);
        }
      } catch (err) {
        this.ui.setStatus(err instanceof Error ? err.message : String(err));
      }
    });

    this.ui.onDeviceChange((id) => {
      if (!id) {
        this.midi.disconnect();
        this.ui.setStatus("未接続");
        return;
      }
      try {
        this.midi.connect(id);
      } catch (err) {
        this.ui.setStatus(err instanceof Error ? err.message : String(err));
      }
    });

    this.ui.onMicToggle(async () => {
      try {
        if (this.mic.isActive) {
          await this.mic.stop();
          this.ui.setMicActive(false);
          this.ui.setStatus("マイク入力を停止しました");
        } else {
          await this.mic.start(this.preferredMicDeviceId);
          const devices = await this.mic.listInputDevices();
          this.ui.populateMicDevices(devices);
          if (this.mic.currentDeviceId) {
            this.ui.selectMicDevice(this.mic.currentDeviceId);
          }
          this.ui.setMicActive(true);
          this.ui.setStatus("マイク入力を開始しました");
        }
      } catch (err) {
        this.ui.setMicActive(false);
        this.ui.setStatus(err instanceof Error ? err.message : String(err));
      }
    });

    this.ui.onAudioToggle(async () => {
      try {
        const next = !this.synth.isEnabled;
        await this.synth.setEnabled(next);
        this.ui.setAudioActive(next);
        this.ui.setStatus(next ? "簡易音声出力を有効化しました" : "簡易音声出力を無効化しました");
      } catch (err) {
        this.ui.setAudioActive(false);
        this.ui.setStatus(err instanceof Error ? err.message : String(err));
      }
    });

    this.ui.onMicDeviceChange(async (deviceId) => {
      this.preferredMicDeviceId = deviceId || null;
      if (!this.mic.isActive) return;
      try {
        await this.mic.stop();
        await this.mic.start(this.preferredMicDeviceId);
        this.ui.setMicActive(true);
        this.ui.setStatus("マイク入力デバイスを切り替えました");
      } catch (err) {
        this.ui.setMicActive(false);
        this.ui.setStatus(err instanceof Error ? err.message : String(err));
      }
    });

    this.ui.onMidiFileSelect(async (file) => {
      try {
        const buf = await file.arrayBuffer();
        const info = await this.midiFilePlayer.load(buf);
        this.ui.setMidiFileLoaded(true);
        this.ui.setMidiFilePlaying(false);
        this.ui.setStatus(
          `MIDI読込: ${file.name} (${info.notes} notes, ${info.duration.toFixed(1)}s)`,
        );
      } catch (err) {
        this.ui.setMidiFileLoaded(false);
        this.ui.setMidiFilePlaying(false);
        this.ui.setStatus(`MIDI読み込み失敗: ${err instanceof Error ? err.message : String(err)}`);
      }
    });

    this.ui.onMidiFilePlayToggle(() => {
      if (!this.midiFilePlayer.isLoaded) {
        this.ui.setStatus("先に MIDI ファイルを読み込んでください");
        return;
      }
      if (this.midiFilePlayer.isPlaying) {
        this.midiFilePlayer.stop();
        this.ui.setMidiFilePlaying(false);
        this.ui.setStatus("MIDI ファイル再生を停止しました");
      } else {
        this.midiFilePlayer.play();
        this.ui.setMidiFilePlaying(true);
        this.ui.setStatus("MIDI ファイル再生を開始しました");
      }
    });

    this.bus.on("midi:connected", ({ deviceName }) => {
      this.ui.setStatus(`接続中: ${deviceName}`);
    });
    this.bus.on("midi:disconnected", () => {
      this.ui.setStatus("デバイスが切断されました");
    });
    this.bus.on("midi:note", (ev) => {
      if (ev.type === "noteon") this.synth.noteOn(ev.note, ev.velocity);
      else this.synth.noteOff(ev.note);
    });

    this.ui.onSettingsChange((settings) => {
      this.settings = settings;
      this.bus.emit("settings:changed", this.settings);
    });

    this.ui.onReset(() => {
      this.settings = { ...DEFAULT_SETTINGS };
      this.ui.applySettings(this.settings);
      this.simulation.reset();
      this.midiFilePlayer.stop();
      this.ui.setMidiFilePlaying(false);
      this.bus.emit("settings:changed", this.settings);
      this.ui.setStatus("設定と表示中のノーツをリセットしました");
    });
  }

  private onResize = (): void => {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = parent.clientWidth;
    const height = parent.clientHeight;
    this.renderer.resize(width, height, dpr);
    this.simulation.resize(width, height);
  };
}

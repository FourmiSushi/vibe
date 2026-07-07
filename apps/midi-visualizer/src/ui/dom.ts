import type { AppSettings, NoteRangePreset, SkinPresetId } from "../core/types.js";
import type { AppUI } from "../VisualizerApp.js";
import { DEFAULT_SETTINGS } from "../config/defaults.js";
import { listSkins, registerCustomSkin, type VisualSkin } from "../render/skins.js";

export function createDomUI(): AppUI {
  const connectBtn = mustGet<HTMLButtonElement>("connect-midi");
  const micBtn = mustGet<HTMLButtonElement>("connect-mic");
  const audioBtn = mustGet<HTMLButtonElement>("audio-toggle");
  const midiFileInput = mustGet<HTMLInputElement>("midi-file");
  const midiFilePlayBtn = mustGet<HTMLButtonElement>("midi-file-play");
  const resetBtn = mustGet<HTMLButtonElement>("reset-settings");
  const deviceSelect = mustGet<HTMLSelectElement>("midi-device");
  const micDeviceSelect = mustGet<HTMLSelectElement>("mic-device");
  const micViewSelect = mustGet<HTMLSelectElement>("mic-view");
  const bpmInput = mustGet<HTMLInputElement>("bpm");
  const scrollBeatsInput = mustGet<HTMLInputElement>("scroll-beats");
  const timingDistanceSelect = mustGet<HTMLSelectElement>("timing-distance");
  const positionSelect = mustGet<HTMLSelectElement>("keyboard-position");
  const rangeSelect = mustGet<HTMLSelectElement>("note-range");
  const skinSelect = mustGet<HTMLSelectElement>("skin-preset");
  const skinImportInput = mustGet<HTMLInputElement>("skin-import");
  const bgImageInput = mustGet<HTMLInputElement>("bg-image");
  const bgFitSelect = mustGet<HTMLSelectElement>("bg-fit");
  const bgOpacityInput = mustGet<HTMLInputElement>("bg-opacity");
  const statusEl = mustGet<HTMLParagraphElement>("status");

  const connectHandlers: (() => void)[] = [];
  const deviceHandlers: ((id: string) => void)[] = [];
  const micDeviceHandlers: ((id: string) => void)[] = [];
  const settingsHandlers: ((settings: AppSettings) => void)[] = [];
  const resetHandlers: (() => void)[] = [];
  const audioHandlers: (() => void)[] = [];
  const midiFileSelectHandlers: ((file: File) => void)[] = [];
  const midiFilePlayHandlers: (() => void)[] = [];

  connectBtn.addEventListener("click", () => {
    for (const h of connectHandlers) h();
  });
  const micHandlers: (() => void)[] = [];
  micBtn.addEventListener("click", () => {
    for (const h of micHandlers) h();
  });
  audioBtn.addEventListener("click", () => {
    for (const h of audioHandlers) h();
  });
  midiFileInput.addEventListener("change", () => {
    const f = midiFileInput.files?.[0];
    if (!f) return;
    for (const h of midiFileSelectHandlers) h(f);
    midiFileInput.value = "";
  });
  midiFilePlayBtn.addEventListener("click", () => {
    for (const h of midiFilePlayHandlers) h();
  });

  resetBtn.addEventListener("click", () => {
    for (const h of resetHandlers) h();
  });

  deviceSelect.addEventListener("change", () => {
    for (const h of deviceHandlers) h(deviceSelect.value);
  });
  micDeviceSelect.addEventListener("change", () => {
    for (const h of micDeviceHandlers) h(micDeviceSelect.value);
  });

  const readFromDom = (): AppSettings => {
    const ratioOpt = TIMING_OPTION_VALUES.find(
      (o) => o.value === timingDistanceSelect.value,
    );
    return {
      bpm: clamp(Number(bpmInput.value), 30, 300),
      scrollBeats: clamp(Number(scrollBeatsInput.value), 0.25, 16),
      timingDistanceRatio: ratioOpt?.ratio ?? 1 / 3,
      keyboardPosition: positionSelect.value as AppSettings["keyboardPosition"],
      noteRange: Number(rangeSelect.value) as NoteRangePreset,
      skinPreset: skinSelect.value as SkinPresetId,
      backgroundImageDataUrl: currentBgDataUrl,
      backgroundOpacity: clamp(Number(bgOpacityInput.value), 0, 1),
      backgroundFit: bgFitSelect.value as AppSettings["backgroundFit"],
      micViewMode: micViewSelect.value as AppSettings["micViewMode"],
    };
  };

  const emitSettings = () => {
    const settings = readFromDom();
    applySettingsToDom(settings);
    for (const h of settingsHandlers) h(settings);
  };

  bpmInput.addEventListener("change", emitSettings);
  scrollBeatsInput.addEventListener("change", emitSettings);
  timingDistanceSelect.addEventListener("change", emitSettings);
  positionSelect.addEventListener("change", emitSettings);
  rangeSelect.addEventListener("change", emitSettings);
  skinSelect.addEventListener("change", emitSettings);
  bgFitSelect.addEventListener("change", emitSettings);
  bgOpacityInput.addEventListener("change", emitSettings);
  micViewSelect.addEventListener("change", emitSettings);

  let currentBgDataUrl: string | null = DEFAULT_SETTINGS.backgroundImageDataUrl;

  skinImportInput.addEventListener("change", async () => {
    const file = skinImportInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as VisualSkin;
      const skin = registerCustomSkin(parsed);
      refreshSkinOptions();
      skinSelect.value = skin.id;
      emitSettings();
      statusEl.textContent = `スキンを読み込みました: ${skin.name}`;
    } catch (err) {
      statusEl.textContent = `スキン読み込み失敗: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      skinImportInput.value = "";
    }
  });

  bgImageInput.addEventListener("change", async () => {
    const file = bgImageInput.files?.[0];
    if (!file) return;
    try {
      currentBgDataUrl = await readFileAsDataUrl(file);
      emitSettings();
      statusEl.textContent = `背景画像を読み込みました: ${file.name}`;
    } catch (err) {
      statusEl.textContent = `背景画像の読み込み失敗: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      bgImageInput.value = "";
    }
  });

  refreshSkinOptions();
  midiFilePlayBtn.disabled = true;
  midiFilePlayBtn.textContent = "▶";

  return {
    onConnect(handler) {
      connectHandlers.push(handler);
    },
    onDeviceChange(handler) {
      deviceHandlers.push(handler);
    },
    onMicDeviceChange(handler) {
      micDeviceHandlers.push(handler);
    },
    onAudioToggle(handler) {
      audioHandlers.push(handler);
    },
    onMidiFileSelect(handler) {
      midiFileSelectHandlers.push(handler);
    },
    onMidiFilePlayToggle(handler) {
      midiFilePlayHandlers.push(handler);
    },
    onMicToggle(handler) {
      micHandlers.push(handler);
    },
    onSettingsChange(handler) {
      settingsHandlers.push(handler);
    },
    onReset(handler) {
      resetHandlers.push(handler);
    },
    applySettings(settings) {
      applySettingsToDom(settings);
    },
    readSettings() {
      return readFromDom();
    },
    populateDevices(inputs) {
      deviceSelect.innerHTML = "";
      if (inputs.length === 0) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "（デバイスなし）";
        deviceSelect.appendChild(opt);
        deviceSelect.disabled = true;
        return;
      }
      for (const input of inputs) {
        const opt = document.createElement("option");
        opt.value = input.id;
        opt.textContent = input.name ?? input.id;
        deviceSelect.appendChild(opt);
      }
      deviceSelect.disabled = false;
    },
    populateMicDevices(inputs) {
      micDeviceSelect.innerHTML = "";
      if (inputs.length === 0) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "（デバイスなし）";
        micDeviceSelect.appendChild(opt);
        micDeviceSelect.disabled = true;
        return;
      }
      for (const input of inputs) {
        const opt = document.createElement("option");
        opt.value = input.deviceId;
        opt.textContent = input.label || `Mic ${input.deviceId.slice(0, 6)}`;
        micDeviceSelect.appendChild(opt);
      }
      micDeviceSelect.disabled = false;
    },
    selectDevice(id) {
      deviceSelect.value = id;
    },
    selectMicDevice(id) {
      micDeviceSelect.value = id;
    },
    setMicActive(active) {
      micBtn.classList.toggle("active", active);
    },
    setAudioActive(active) {
      audioBtn.classList.toggle("active", active);
      audioBtn.textContent = active ? "🔊 簡易音声 ON" : "🔈 簡易音声 OFF";
    },
    setMidiFileLoaded(loaded) {
      midiFilePlayBtn.disabled = !loaded;
      midiFilePlayBtn.classList.toggle("ready", loaded);
    },
    setMidiFilePlaying(playing) {
      midiFilePlayBtn.classList.toggle("active", playing);
      midiFilePlayBtn.textContent = playing ? "⏹" : "▶";
    },
    setStatus(message) {
      statusEl.textContent = message;
    },
  };

  function applySettingsToDom(settings: AppSettings): void {
    bpmInput.value = String(settings.bpm);
    scrollBeatsInput.value = String(settings.scrollBeats);
    timingDistanceSelect.value = closestTimingOption(settings.timingDistanceRatio);
    positionSelect.value = settings.keyboardPosition;
    rangeSelect.value = String(settings.noteRange);
    skinSelect.value = settings.skinPreset;
    bgFitSelect.value = settings.backgroundFit;
    bgOpacityInput.value = String(settings.backgroundOpacity);
    micViewSelect.value = settings.micViewMode;
    currentBgDataUrl = settings.backgroundImageDataUrl;
    if (!optionExists(skinSelect, settings.skinPreset)) {
      refreshSkinOptions();
      skinSelect.value = settings.skinPreset;
    }
  }
}

function refreshSkinOptions(): void {
  const skinSelect = mustGet<HTMLSelectElement>("skin-preset");
  const current = skinSelect.value;
  skinSelect.innerHTML = "";
  for (const skin of listSkins()) {
    const opt = document.createElement("option");
    opt.value = skin.id;
    opt.textContent = skin.name;
    skinSelect.appendChild(opt);
  }
  if (optionExists(skinSelect, current)) skinSelect.value = current;
}

function optionExists(select: HTMLSelectElement, value: string): boolean {
  return [...select.options].some((o) => o.value === value);
}

const TIMING_OPTION_VALUES = [
  { value: "0.25", ratio: 0.25 },
  { value: "0.333", ratio: 1 / 3 },
  { value: "0.5", ratio: 0.5 },
  { value: "1", ratio: 1 },
] as const;

function closestTimingOption(ratio: number): string {
  let bestValue: string = TIMING_OPTION_VALUES[0]!.value;
  let bestDiff = Math.abs(TIMING_OPTION_VALUES[0]!.ratio - ratio);
  for (const opt of TIMING_OPTION_VALUES) {
    const diff = Math.abs(opt.ratio - ratio);
    if (diff < bestDiff) {
      bestValue = opt.value;
      bestDiff = diff;
    }
  }
  return bestValue;
}

function mustGet<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} が見つかりません`);
  return el as T;
}

function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function readInitialSettings(): AppSettings {
  return { ...DEFAULT_SETTINGS };
}

async function readFileAsDataUrl(file: File): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("FileReader error"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

/** キーボードでのデモ入力（MIDI なしでも動作確認可能） */
export function attachKeyboardDemo(
  onNote: (type: "noteon" | "noteoff", note: number, velocity: number) => void,
): void {
  const keyToNote: Record<string, number> = {
    a: 60,
    w: 61,
    s: 62,
    e: 63,
    d: 64,
    f: 65,
    t: 66,
    g: 67,
    y: 68,
    h: 69,
    u: 70,
    j: 71,
    k: 72,
  };
  const held = new Set<string>();

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    const note = keyToNote[e.key.toLowerCase()];
    if (note === undefined) return;
    if (held.has(e.key)) return;
    held.add(e.key);
    onNote("noteon", note, 100);
  });

  window.addEventListener("keyup", (e) => {
    const note = keyToNote[e.key.toLowerCase()];
    if (note === undefined) return;
    held.delete(e.key);
    onNote("noteoff", note, 0);
  });
}

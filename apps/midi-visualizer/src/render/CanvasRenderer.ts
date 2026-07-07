import type { KeyRect, RenderFrame } from "../core/types.js";
import { isBlackKey } from "./KeyboardLayout.js";
import type { IRenderer } from "./IRenderer.js";
import { getSkin, type VisualSkin } from "./skins.js";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
const MAX_PARTICLES = 1600;

type Particle = {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  glow: boolean;
};

export class CanvasRenderer implements IRenderer {
  private width = 0;
  private height = 0;
  private bgImage: HTMLImageElement | null = null;
  private bgSrc: string | null = null;
  private bgReady = false;
  private readonly particles: Particle[] = [];
  private nextParticleIndex = 0;
  private readonly prevActiveCounts = new Map<number, number>();
  private keyLookupRef: RenderFrame["layout"]["keys"] | null = null;
  private readonly keyByNote = new Map<number, KeyRect>();

  constructor(private readonly canvas: HTMLCanvasElement) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0,
        size: 1,
        color: "#fff",
        glow: false,
      });
    }
  }

  resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    const ctx = this.canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  render(frame: RenderFrame): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;

    const skin = getSkin(frame.settings.skinPreset);
    const { layout, settings } = frame;
    this.updateKeyLookup(layout.keys);

    ctx.fillStyle = skin.background;
    ctx.fillRect(0, 0, this.width, this.height);
    this.drawBackgroundImage(ctx, settings);

    this.drawPlayfield(ctx, layout, settings.keyboardPosition, skin);
    this.drawTravelingNotes(ctx, frame, skin);
    this.emitParticles(frame, skin);
    this.updateAndDrawParticles(ctx, frame.dt);
    this.drawMicMonitor(ctx, frame, skin);
    this.drawKeyboard(ctx, layout, frame.activeNotes, settings.keyboardPosition, skin);
  }

  dispose(): void {
    const ctx = this.canvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, this.width, this.height);
    this.prevActiveCounts.clear();
  }

  private drawBackgroundImage(
    ctx: CanvasRenderingContext2D,
    settings: RenderFrame["settings"],
  ): void {
    if (!settings.backgroundImageDataUrl) return;
    if (this.bgSrc !== settings.backgroundImageDataUrl) {
      this.bgSrc = settings.backgroundImageDataUrl;
      this.bgReady = false;
      const img = new Image();
      img.onload = () => {
        this.bgReady = true;
      };
      img.onerror = () => {
        this.bgReady = false;
      };
      img.src = this.bgSrc;
      this.bgImage = img;
    }
    if (!this.bgImage || !this.bgReady) return;

    const fit = settings.backgroundFit;
    const iw = this.bgImage.width;
    const ih = this.bgImage.height;
    if (iw <= 0 || ih <= 0) return;

    let dw = this.width;
    let dh = this.height;
    if (fit !== "stretch") {
      const scale = fit === "cover"
        ? Math.max(this.width / iw, this.height / ih)
        : Math.min(this.width / iw, this.height / ih);
      dw = iw * scale;
      dh = ih * scale;
    }
    const dx = (this.width - dw) * 0.5;
    const dy = (this.height - dh) * 0.5;
    ctx.save();
    ctx.globalAlpha = settings.backgroundOpacity;
    ctx.drawImage(this.bgImage, dx, dy, dw, dh);
    ctx.restore();
  }

  private drawPlayfield(
    ctx: CanvasRenderingContext2D,
    layout: RenderFrame["layout"],
    position: RenderFrame["settings"]["keyboardPosition"],
    skin: VisualSkin,
  ): void {
    const { playfield, keys } = layout;
    const isTop = position === "top";

    ctx.save();
    ctx.globalAlpha = 0.68;
    for (const key of keys) {
      ctx.fillStyle = key.isBlack ? skin.playfield.blackLane : skin.playfield.whiteLane;
      if (isTop) {
        ctx.fillRect(key.x, playfield.y, key.width, playfield.height);
      } else {
        ctx.fillRect(playfield.x, key.y, playfield.width, key.height);
      }
    }
    ctx.restore();

    ctx.lineWidth = 1;
    for (const key of keys) {
      ctx.strokeStyle = skin.grid.lane;
      if (isTop) {
        const x = Math.round(key.x) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, playfield.y);
        ctx.lineTo(x, playfield.y + playfield.height);
        ctx.stroke();
      } else {
        const y = Math.round(key.y) + 0.5;
        ctx.beginPath();
        ctx.moveTo(playfield.x, y);
        ctx.lineTo(playfield.x + playfield.width, y);
        ctx.stroke();
      }
      if (key.note % 12 === 0) {
        ctx.strokeStyle = skin.grid.octave;
        if (isTop) {
          const x = Math.round(key.x) + 0.5;
          ctx.beginPath();
          ctx.moveTo(x, playfield.y);
          ctx.lineTo(x, playfield.y + playfield.height);
          ctx.stroke();
        } else {
          const y = Math.round(key.y) + 0.5;
          ctx.beginPath();
          ctx.moveTo(playfield.x, y);
          ctx.lineTo(playfield.x + playfield.width, y);
          ctx.stroke();
        }
        ctx.strokeStyle = skin.grid.lane;
      }
    }
  }

  private drawTravelingNotes(
    ctx: CanvasRenderingContext2D,
    frame: RenderFrame,
    skin: VisualSkin,
  ): void {
    const { settings, travelingNotes } = frame;
    const isTop = settings.keyboardPosition === "top";

    for (const note of travelingNotes) {
      const lane = this.keyByNote.get(note.midiNote);
      if (!lane) continue;

      const color = resolveNoteColor(note.midiNote, note.velocity, skin);
      const pad = 1;

      let x: number;
      let y: number;
      let w: number;
      let h: number;

      if (isTop) {
        x = lane.x + pad;
        w = Math.max(2, lane.width - pad * 2);
        y = note.tailPos;
        h = Math.max(2, note.headPos - note.tailPos);
      } else {
        y = lane.y + pad;
        h = Math.max(2, lane.height - pad * 2);
        x = note.headPos;
        w = Math.max(2, note.tailPos - note.headPos);
      }

      ctx.save();
      ctx.globalAlpha = skin.note.opacity;
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";

      if (skin.note.glow) {
        ctx.shadowColor = color;
        ctx.shadowBlur = skin.note.glowBlur;
      }

      if (skin.note.gradient) {
        const grad = isTop
          ? ctx.createLinearGradient(x, y, x, y + h)
          : ctx.createLinearGradient(x, y, x + w, y);
        grad.addColorStop(0, withAlpha(color, 0.35));
        grad.addColorStop(1, color);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = color;
      }

      if (skin.note.rounded) {
        roundRect(ctx, x, y, w, h, Math.min(4, w / 3, h / 3));
        ctx.fill();
      } else {
        ctx.fillRect(x, y, w, h);
      }

      ctx.shadowBlur = 0;

      if (skin.note.showHead) {
        if (isTop) {
          this.drawNoteHead(ctx, x, y + h - 3, w, 5, color, skin);
        } else {
          this.drawNoteHead(ctx, x, y, 5, h, color, skin);
        }
      }

      ctx.restore();
    }
  }

  private emitParticles(frame: RenderFrame, skin: VisualSkin): void {
    const { activeNotes, layout, settings } = frame;
    const isTop = settings.keyboardPosition === "top";
    const intensity = this.onEffectIntensity(skin);

    // note on バースト: 押下数が増えた瞬間だけ生成
    for (const [note, count] of activeNotes) {
      const prev = this.prevActiveCounts.get(note) ?? 0;
      if (count > prev) {
        const lane = this.keyByNote.get(note);
        if (!lane) continue;
        const color = resolveNoteColor(note, 110, skin);
        this.spawnLaneBurst(
          lane,
          layout.playfield,
          color,
          isTop ? "down" : "left",
          skin.note.glow,
          intensity,
          isTop,
        );
      }
    }

    this.prevActiveCounts.clear();
    for (const [note, count] of activeNotes) {
      this.prevActiveCounts.set(note, count);
    }
  }

  private onEffectIntensity(skin: VisualSkin): number {
    if (skin.id === "neon") return 1.05;
    if (skin.id === "synthwave") return 0.95;
    return skin.note.glow ? 1.35 : 1.1;
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    direction: "down" | "left",
    glow: boolean,
    intensity: number,
  ): void {
    const count = Math.floor(18 * intensity);
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 0.9;
      const speed = (36 + Math.random() * 92) * intensity;
      const main = speed * (0.78 + Math.random() * 0.28);
      const side = Math.sin(spread) * speed * 0.45;
      const vx = direction === "left" ? -main : side;
      const vy = direction === "down" ? main : side;
      this.spawnParticle({
        x,
        y,
        vx: vx + (Math.random() - 0.5) * 8,
        vy: vy + (Math.random() - 0.5) * 8,
        life: 0.34 + Math.random() * 0.28,
        size: (2 + Math.random() * 3.8) * intensity,
        color,
        glow,
      });
    }
  }

  private spawnLaneBurst(
    lane: KeyRect,
    playfield: RenderFrame["layout"]["playfield"],
    color: string,
    direction: "down" | "left",
    glow: boolean,
    intensity: number,
    isTop: boolean,
  ): void {
    const emitCount = Math.floor(7 * intensity);
    for (let i = 0; i < emitCount; i++) {
      const x = isTop ? lane.x + Math.random() * lane.width : playfield.width - 3;
      const y = isTop ? playfield.y + 2 : lane.y + Math.random() * lane.height;
      this.spawnBurst(x, y, color, direction, glow, intensity);
      this.spawnRing(x, y, color, glow, intensity * 0.75);
    }
  }

  private spawnRing(
    x: number,
    y: number,
    color: string,
    glow: boolean,
    intensity: number,
  ): void {
    const count = Math.floor(22 * intensity);
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const speed = (28 + Math.random() * 40) * intensity;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.22 + Math.random() * 0.16,
        size: (1.4 + Math.random() * 1.8) * intensity,
        color,
        glow,
      });
    }
  }

  private spawnParticle(input: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    size: number;
    color: string;
    glow: boolean;
  }): void {
    const p = this.particles[this.nextParticleIndex]!;
    this.nextParticleIndex = (this.nextParticleIndex + 1) % this.particles.length;
    p.active = true;
    p.x = input.x;
    p.y = input.y;
    p.vx = input.vx;
    p.vy = input.vy;
    p.life = input.life;
    p.maxLife = input.life;
    p.size = input.size;
    p.color = input.color;
    p.glow = input.glow;
  }

  private updateAndDrawParticles(ctx: CanvasRenderingContext2D, dt: number): void {
    const step = Math.max(0.001, dt);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    let shadowEnabled = false;
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= step;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.vx *= 0.985;
      p.vy *= 0.985;
      const t = p.life / p.maxLife;

      ctx.globalAlpha = 0.78 * t;
      if (p.glow) {
        if (!shadowEnabled) {
          shadowEnabled = true;
          ctx.shadowBlur = 18;
        }
        ctx.shadowColor = p.color;
      } else if (shadowEnabled) {
        shadowEnabled = false;
        ctx.shadowBlur = 0;
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.4, p.size * t), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private updateKeyLookup(keys: RenderFrame["layout"]["keys"]): void {
    if (this.keyLookupRef === keys) return;
    this.keyLookupRef = keys;
    this.keyByNote.clear();
    for (const key of keys) {
      this.keyByNote.set(key.note, key);
    }
  }

  private drawNoteHead(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    skin: VisualSkin,
  ): void {
    ctx.fillStyle = skin.note.glow ? color : "#ffffff";
    ctx.globalAlpha = skin.note.glow ? 0.6 : 0.4;
    if (skin.note.rounded) {
      roundRect(ctx, x, y, w, h, 2);
      ctx.fill();
    } else {
      ctx.fillRect(x, y, w, h);
    }
    ctx.globalAlpha = skin.note.opacity;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  private drawKeyboard(
    ctx: CanvasRenderingContext2D,
    layout: RenderFrame["layout"],
    activeNotes: ReadonlyMap<number, number>,
    position: RenderFrame["settings"]["keyboardPosition"],
    skin: VisualSkin,
  ): void {
    const isRight = position === "right";
    const kb = skin.keyboard;

    for (const key of layout.keys) {
      const active = activeNotes.has(key.note);
      ctx.fillStyle = active
        ? key.isBlack
          ? kb.blackActive
          : kb.whiteActive
        : key.isBlack
          ? kb.blackIdle
          : kb.whiteIdle;

      ctx.fillRect(key.x, key.y, key.width, key.height);
      ctx.strokeStyle = kb.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(key.x + 0.5, key.y + 0.5, key.width - 1, key.height - 1);

      if (active) {
        this.drawLaneHighlight(ctx, key, isRight, kb.highlight);
      }

      if (isRight && shouldLabelKey(key)) {
        this.drawKeyLabel(ctx, key, kb.labelWhite, kb.labelBlack);
      }
    }
  }

  private drawMicMonitor(
    ctx: CanvasRenderingContext2D,
    frame: RenderFrame,
    skin: VisualSkin,
  ): void {
    if (frame.settings.micViewMode === "spectrum") {
      this.drawMicSpectrum(ctx, frame);
      return;
    }
    const wave = frame.micWaveform;
    if (!wave || wave.length === 0) return;
    const { playfield } = frame.layout;
    const h = Math.max(48, Math.min(120, playfield.height * 0.2));
    const y0 = playfield.y + playfield.height - h - 6;
    const x0 = playfield.x + 6;
    const w = playfield.width - 12;
    const mid = y0 + h * 0.5;

    ctx.save();
    ctx.fillStyle = "rgba(10, 12, 20, 0.45)";
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);

    const accent = skin.keyboard.highlight;
    ctx.strokeStyle = withAlpha(accent.startsWith("hsl") ? accent : "hsl(200 80% 60%)", 0.85);
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < wave.length; i++) {
      const x = x0 + (i / (wave.length - 1)) * w;
      const y = mid + wave[i]! * (h * 0.38);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawMicSpectrum(
    ctx: CanvasRenderingContext2D,
    frame: RenderFrame,
  ): void {
    const spectrum = frame.micSpectrum;
    if (!spectrum || spectrum.length === 0) return;
    const { playfield } = frame.layout;
    const h = Math.max(56, Math.min(140, playfield.height * 0.24));
    const y0 = playfield.y + playfield.height - h - 6;
    const x0 = playfield.x + 6;
    const w = playfield.width - 12;
    const barCount = Math.min(96, spectrum.length);
    const barW = w / barCount;

    ctx.save();
    ctx.fillStyle = "rgba(10, 12, 20, 0.45)";
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);

    for (let i = 0; i < barCount; i++) {
      const v = spectrum[i]! / 255;
      const bh = Math.max(2, v * (h - 6));
      const x = x0 + i * barW;
      const y = y0 + h - bh - 2;
      const hue = 190 + i * 0.8;
      ctx.fillStyle = `hsl(${hue.toFixed(1)} 82% ${(44 + v * 28).toFixed(1)}%)`;
      ctx.fillRect(x + 0.4, y, Math.max(1, barW - 0.8), bh);
    }
    ctx.restore();
  }

  private drawLaneHighlight(
    ctx: CanvasRenderingContext2D,
    key: KeyRect,
    isRight: boolean,
    color: string,
  ): void {
    ctx.save();
    ctx.fillStyle = color;
    if (isRight) {
      ctx.fillRect(key.x, key.y + 1, 3, key.height - 2);
    } else {
      ctx.fillRect(key.x + 1, key.y + key.height - 3, key.width - 2, 3);
    }
    ctx.restore();
  }

  private drawKeyLabel(
    ctx: CanvasRenderingContext2D,
    key: KeyRect,
    labelWhite: string,
    labelBlack: string,
  ): void {
    const name = NOTE_NAMES[key.note % 12]!;
    const octave = Math.floor(key.note / 12) - 1;
    const label = `${name}${octave}`;
    const fontSize = Math.min(11, Math.max(7, key.height * 0.55));

    ctx.fillStyle = key.isBlack ? labelBlack : labelWhite;
    ctx.font = `${fontSize}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, key.x + 5, key.y + key.height / 2);
  }
}

function shouldLabelKey(key: KeyRect): boolean {
  if (key.note % 12 !== 0) return false;
  return key.height >= 10;
}

function resolveNoteColor(midiNote: number, velocity: number, skin: VisualSkin): string {
  switch (skin.note.colorMode) {
    case "velocity": {
      const light = 25 + (velocity / 127) * 65;
      return `hsl(0 0% ${light.toFixed(1)}%)`;
    }
    case "accent": {
      const spread = ((midiNote % 12) / 12) * 50 - 25;
      const hue = (skin.note.accentHue + spread + 360) % 360;
      const light = 42 + (velocity / 127) * 28;
      return `hsl(${hue.toFixed(1)} 85% ${light.toFixed(1)}%)`;
    }
    case "pitch":
    default: {
      const hue = ((midiNote * 3.1) % 360 + 360) % 360;
      const sat = isBlackKey(midiNote) ? 72 : 65;
      const light = 38 + (velocity / 127) * 22;
      return `hsl(${hue.toFixed(1)} ${sat}% ${light.toFixed(1)}%)`;
    }
  }
}

function withAlpha(hslColor: string, alpha: number): string {
  // モダン CSS 構文: hsl(H S L / A)
  if (hslColor.includes("/")) return hslColor;
  return hslColor.replace(/\)\s*$/, ` / ${alpha})`);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

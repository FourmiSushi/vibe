import type { SkinPresetId } from "../core/types.js";

export interface VisualSkin {
  id: SkinPresetId;
  name: string;
  background: string;
  playfield: { whiteLane: string; blackLane: string };
  grid: { lane: string; octave: string };
  keyboard: {
    whiteIdle: string;
    whiteActive: string;
    blackIdle: string;
    blackActive: string;
    border: string;
    highlight: string;
    labelWhite: string;
    labelBlack: string;
  };
  note: {
    colorMode: "pitch" | "velocity" | "accent";
    accentHue: number;
    opacity: number;
    glow: boolean;
    glowBlur: number;
    gradient: boolean;
    rounded: boolean;
    showHead: boolean;
  };
}

const SKINS: Record<string, VisualSkin> = {
  classic: {
    id: "classic",
    name: "Classic DAW",
    background: "#0b0d12",
    playfield: { whiteLane: "#161a24", blackLane: "#12151c" },
    grid: { lane: "rgba(255,255,255,0.06)", octave: "rgba(255,255,255,0.12)" },
    keyboard: {
      whiteIdle: "#d8dbe3",
      whiteActive: "#b8ccff",
      blackIdle: "#252a36",
      blackActive: "#3d5a9e",
      border: "#3a4154",
      highlight: "#5b8cff",
      labelWhite: "#4a5166",
      labelBlack: "#8b93a7",
    },
    note: {
      colorMode: "pitch",
      accentHue: 220,
      opacity: 0.9,
      glow: false,
      glowBlur: 0,
      gradient: false,
      rounded: false,
      showHead: true,
    },
  },
  neon: {
    id: "neon",
    name: "Neon",
    background: "#050508",
    playfield: { whiteLane: "#0a0c14", blackLane: "#06070d" },
    grid: { lane: "rgba(0,255,200,0.05)", octave: "rgba(0,255,200,0.14)" },
    keyboard: {
      whiteIdle: "#1a2030",
      whiteActive: "#00ffc8",
      blackIdle: "#0d1018",
      blackActive: "#ff2a6d",
      border: "#1e2a40",
      highlight: "#00ffc8",
      labelWhite: "#3d5a6a",
      labelBlack: "#6a3d55",
    },
    note: {
      colorMode: "pitch",
      accentHue: 165,
      opacity: 0.95,
      glow: true,
      glowBlur: 16,
      gradient: true,
      rounded: true,
      showHead: true,
    },
  },
  pastel: {
    id: "pastel",
    name: "Pastel",
    background: "#1a1c24",
    playfield: { whiteLane: "#22252f", blackLane: "#1e2129" },
    grid: { lane: "rgba(255,255,255,0.05)", octave: "rgba(255,255,255,0.09)" },
    keyboard: {
      whiteIdle: "#e8e0f0",
      whiteActive: "#ffd6e8",
      blackIdle: "#b8b0c8",
      blackActive: "#c8b8e8",
      border: "#9a92aa",
      highlight: "#f0a8c8",
      labelWhite: "#6a6278",
      labelBlack: "#5a5268",
    },
    note: {
      colorMode: "pitch",
      accentHue: 320,
      opacity: 0.75,
      glow: false,
      glowBlur: 0,
      gradient: true,
      rounded: true,
      showHead: false,
    },
  },
  mono: {
    id: "mono",
    name: "Monochrome",
    background: "#0a0a0a",
    playfield: { whiteLane: "#111111", blackLane: "#0c0c0c" },
    grid: { lane: "rgba(255,255,255,0.05)", octave: "rgba(255,255,255,0.15)" },
    keyboard: {
      whiteIdle: "#d0d0d0",
      whiteActive: "#ffffff",
      blackIdle: "#404040",
      blackActive: "#909090",
      border: "#505050",
      highlight: "#ffffff",
      labelWhite: "#606060",
      labelBlack: "#a0a0a0",
    },
    note: {
      colorMode: "velocity",
      accentHue: 0,
      opacity: 0.85,
      glow: false,
      glowBlur: 0,
      gradient: false,
      rounded: false,
      showHead: true,
    },
  },
  synthwave: {
    id: "synthwave",
    name: "Synthwave",
    background: "#0f0a1a",
    playfield: { whiteLane: "#140f22", blackLane: "#100c1a" },
    grid: { lane: "rgba(255,0,128,0.06)", octave: "rgba(0,240,255,0.15)" },
    keyboard: {
      whiteIdle: "#2a2040",
      whiteActive: "#ff6ad5",
      blackIdle: "#1a1430",
      blackActive: "#00f0ff",
      border: "#4a3060",
      highlight: "#ff6ad5",
      labelWhite: "#a080c0",
      labelBlack: "#60a0c0",
    },
    note: {
      colorMode: "accent",
      accentHue: 300,
      opacity: 0.92,
      glow: true,
      glowBlur: 20,
      gradient: true,
      rounded: true,
      showHead: true,
    },
  },
};

export function getSkin(id: SkinPresetId): VisualSkin {
  return customSkins.get(id) ?? SKINS[id] ?? SKINS.classic;
}

export function listSkins(): VisualSkin[] {
  return [...Object.values(SKINS), ...customSkins.values()];
}

const customSkins = new Map<string, VisualSkin>();

export function registerCustomSkin(input: VisualSkin): VisualSkin {
  const id = normalizeSkinId(input.id);
  const skin: VisualSkin = { ...input, id };
  customSkins.set(id, skin);
  return skin;
}

function normalizeSkinId(raw: string): string {
  const trimmed = raw.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-");
  return trimmed.length > 0 ? trimmed : `custom-${Date.now()}`;
}

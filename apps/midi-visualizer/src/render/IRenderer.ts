import type { RenderFrame } from "../core/types.js";

/** 将来 WebGL / カスタムシェーダー実装に差し替え可能な描画インターフェース */
export interface IRenderer {
  resize(width: number, height: number, dpr: number): void;
  render(frame: RenderFrame): void;
  dispose(): void;
}

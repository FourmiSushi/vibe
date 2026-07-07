import type { RenderFrame } from "../core/types.js";
import type { IRenderer } from "./IRenderer.js";

/**
 * 将来のカスタムシェーダー描画用プレースホルダ。
 * WebGL コンテキストとシェーダーパイプラインをここに実装し、
 * VisualizerApp の renderer 差し替えだけで移行できる。
 */
export class WebGLRenderer implements IRenderer {
  private fallback: IRenderer | null = null;

  constructor(
    _canvas: HTMLCanvasElement,
    fallback: IRenderer,
  ) {
    this.fallback = fallback;
  }

  resize(width: number, height: number, dpr: number): void {
    this.fallback?.resize(width, height, dpr);
  }

  render(frame: RenderFrame): void {
    // TODO: シェーダーでノーツ・鍵盤を描画
    this.fallback?.render(frame);
  }

  dispose(): void {
    this.fallback?.dispose();
    this.fallback = null;
  }
}

/** 押下中キーのポリフォニー対応トラッキング（固定サイズ・GC なし） */
export class ActiveKeyTracker {
  private readonly counts = new Uint16Array(128);

  press(note: number): void {
    if (note < 0 || note > 127) return;
    if (this.counts[note]! < 65535) this.counts[note]!++;
  }

  release(note: number): void {
    if (note < 0 || note > 127) return;
    if (this.counts[note]! > 0) this.counts[note]!--;
  }

  isActive(note: number): boolean {
    return note >= 0 && note <= 127 && this.counts[note]! > 0;
  }

  /** ハイライト用: カウント > 0 のノートのみ */
  snapshot(): ReadonlyMap<number, number> {
    const map = new Map<number, number>();
    for (let n = 0; n < 128; n++) {
      const c = this.counts[n]!;
      if (c > 0) map.set(n, c);
    }
    return map;
  }

  clear(): void {
    this.counts.fill(0);
  }
}

import type { TravelingNote } from "./types.js";

const DEFAULT_CAPACITY = 512;

export class NotePool {
  private readonly pool: TravelingNote[] = [];
  private active: TravelingNote[] = [];
  private nextId = 1;

  constructor(capacity = DEFAULT_CAPACITY) {
    for (let i = 0; i < capacity; i++) {
      this.pool.push(this.createInactive());
    }
  }

  get activeNotes(): readonly TravelingNote[] {
    return this.active;
  }

  acquire(
    midiNote: number,
    velocity: number,
    spawnPos: number,
  ): TravelingNote | null {
    const note = this.pool.pop();
    if (!note) {
      // プール枯渇時は最古のアクティブノーツを再利用（メモリは増やさない）
      const recycled = this.active.shift();
      if (!recycled) return null;
      this.resetNote(recycled, midiNote, velocity, spawnPos);
      this.active.push(recycled);
      return recycled;
    }
    this.resetNote(note, midiNote, velocity, spawnPos);
    this.active.push(note);
    return note;
  }

  releaseByNote(midiNote: number): TravelingNote | null {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const note = this.active[i]!;
      if (note.midiNote === midiNote && !note.released) {
        note.released = true;
        return note;
      }
    }
    return null;
  }

  /** 画面外に出たノーツをプールへ返却 */
  compact(limit: number, direction: 1 | -1): void {
    let write = 0;
    for (let read = 0; read < this.active.length; read++) {
      const note = this.active[read]!;
      const offScreen =
        direction === 1 ? note.tailPos > limit + 64 : note.tailPos < limit - 64;
      if (!offScreen) {
        this.active[write++] = note;
      } else {
        this.deactivate(note);
        this.pool.push(note);
      }
    }
    this.active.length = write;
  }

  private resetNote(
    note: TravelingNote,
    midiNote: number,
    velocity: number,
    spawnPos: number,
  ): void {
    note.id = this.nextId++;
    note.midiNote = midiNote;
    note.velocity = velocity;
    note.headPos = spawnPos;
    note.tailPos = spawnPos;
    note.released = false;
    note.active = true;
  }

  clear(): void {
    for (const note of this.active) {
      this.deactivate(note);
      this.pool.push(note);
    }
    this.active.length = 0;
  }

  private deactivate(note: TravelingNote): void {
    note.active = false;
    note.id = 0;
  }

  private createInactive(): TravelingNote {
    return {
      id: 0,
      midiNote: 0,
      velocity: 0,
      headPos: 0,
      tailPos: 0,
      released: false,
      active: false,
    };
  }
}

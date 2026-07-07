export type EventMap = {
  "midi:note": import("./types.js").MidiNoteEvent;
  "settings:changed": import("./types.js").AppSettings;
  "midi:connected": { deviceName: string };
  "midi:disconnected": void;
};

type Handler<T> = (payload: T) => void;

export class EventBus {
  private readonly listeners = new Map<keyof EventMap, Set<Handler<unknown>>>();

  on<K extends keyof EventMap>(event: K, handler: Handler<EventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(handler as Handler<unknown>);
    return () => set!.delete(handler as Handler<unknown>);
  }

  emit<K extends keyof EventMap>(
    event: K,
    ...args: EventMap[K] extends void ? [] : [EventMap[K]]
  ): void {
    const set = this.listeners.get(event);
    if (!set) return;
    const payload = args[0];
    for (const handler of set) {
      (handler as Handler<EventMap[K]>)(payload as EventMap[K]);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

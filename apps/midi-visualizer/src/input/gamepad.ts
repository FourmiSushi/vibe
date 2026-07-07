type NoteEventType = "noteon" | "noteoff";

const BUTTON_TO_SEMITONE = [
  0, 2, 4, 5, // A/B/X/Y
  7, 9, 11, 12, // LB/RB/LT/RT
  14, 16, 17, 19, // Select/Start/L3/R3
  21, 23, 24, 26, // D-pad
] as const;

const BASE_NOTE = 48; // C3
const PRESS_THRESHOLD = 0.5;

export function attachGamepadInput(
  emit: (type: NoteEventType, note: number, velocity: number) => void,
): () => void {
  if (typeof navigator.getGamepads !== "function") {
    return () => {};
  }

  const pressed = new Map<string, number>();
  let rafId = 0;
  let running = true;

  const poll = () => {
    if (!running) return;
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (!pad) continue;
      for (let i = 0; i < BUTTON_TO_SEMITONE.length; i++) {
        const button = pad.buttons[i];
        if (!button) continue;
        const note = BASE_NOTE + BUTTON_TO_SEMITONE[i]!;
        const key = `${pad.index}:${i}`;
        const isDown = button.pressed || button.value >= PRESS_THRESHOLD;
        const wasDown = pressed.has(key);

        if (isDown && !wasDown) {
          const velocity = Math.max(1, Math.min(127, Math.round(button.value * 127)));
          pressed.set(key, note);
          emit("noteon", note, velocity);
        } else if (!isDown && wasDown) {
          pressed.delete(key);
          emit("noteoff", note, 0);
        }
      }
    }
    rafId = requestAnimationFrame(poll);
  };

  rafId = requestAnimationFrame(poll);

  return () => {
    running = false;
    cancelAnimationFrame(rafId);
    for (const note of pressed.values()) {
      emit("noteoff", note, 0);
    }
    pressed.clear();
  };
}


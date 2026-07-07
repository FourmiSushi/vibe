import { VisualizerApp } from "./VisualizerApp.js";
import { CanvasRenderer } from "./render/CanvasRenderer.js";
import { createDomUI, readInitialSettings, attachKeyboardDemo } from "./ui/dom.js";
import { attachGamepadInput } from "./input/gamepad.js";

const canvas = document.getElementById("visualizer");
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("#visualizer canvas が見つかりません");
}

const ui = createDomUI();
const renderer = new CanvasRenderer(canvas);
const app = new VisualizerApp(canvas, renderer, readInitialSettings(), ui);

attachKeyboardDemo((type, note, velocity) => {
  app.eventBus.emit("midi:note", {
    type,
    note,
    velocity,
    channel: 0,
    timestamp: performance.now(),
  });
});

const detachGamepad = attachGamepadInput((type, note, velocity) => {
  app.eventBus.emit("midi:note", {
    type,
    note,
    velocity,
    channel: 1,
    timestamp: performance.now(),
  });
});

window.addEventListener("beforeunload", () => {
  detachGamepad();
});

app.start();

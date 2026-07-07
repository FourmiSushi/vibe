import { defineConfig } from "vite";

export default defineConfig({
  root: ".",
  base: process.env.GITHUB_ACTIONS ? "/vibe/midi-visualizer/" : "/",
  server: {
    port: 5173,
    open: true,
  },
  build: {
    outDir: "dist",
    sourcemap: true,
  },
});

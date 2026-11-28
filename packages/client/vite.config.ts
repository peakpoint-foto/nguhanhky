import { resolve } from "node:path";
import { defineConfig } from "vite";

const __dirname = import.meta.dirname;

export default defineConfig({
  server: {
    port: 5173,
    fs: { allow: ["../.."] },
  },
  build: {
    target: "es2022",
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        perf: resolve(__dirname, "perf.html"),
        art: resolve(__dirname, "art.html"),
      },
    },
  },
});

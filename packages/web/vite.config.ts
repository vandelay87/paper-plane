import { bootstrapTheme, preloadFonts } from "@akli-dev/ui/vite-plugin";
import react from "@vitejs/plugin-react";
import { defaultClientConditions } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), bootstrapTheme(), preloadFonts()],
  resolve: {
    // Use core's TypeScript source (see its package.json exports), so the dev
    // server, tests and build never need core built first.
    conditions: ["paper-plane-source", ...defaultClientConditions],
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    server: {
      deps: {
        // @akli-dev/ui's compiled JS imports its own CSS, which Node cannot
        // load; inlining runs it through Vite, which handles CSS.
        inline: ["@akli-dev/ui"],
      },
    },
  },
});

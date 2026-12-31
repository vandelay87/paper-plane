import { defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Resolve `@akli-dev/paper-plane` to src/ (see package.json exports), so
  // tests never need, or silently run against, a built dist/. Tests run in
  // Node, which Vite resolves with its SSR (server) conditions.
  ssr: {
    resolve: {
      conditions: ["paper-plane-source", ...defaultServerConditions],
    },
  },
  test: {
    environment: "node",
  },
});

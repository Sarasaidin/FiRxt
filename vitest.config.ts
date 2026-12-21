
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // Render dashboard JSX in unit tests without changing Next's jsx: preserve.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});

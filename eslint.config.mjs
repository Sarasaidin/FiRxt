import { FlatCompat } from "@eslint/eslintrc";
import { fileURLToPath } from "node:url";

// Reuse the installed Next.js rules without invoking next lint or loading env files.
const compat = new FlatCompat({ baseDirectory: fileURLToPath(new URL(".", import.meta.url)) });
const config = [
  { ignores: [".next/**", "node_modules/**", "test-results/**", "playwright-report/**"] },
  ...compat.extends("next/core-web-vitals"),
];
export default config;

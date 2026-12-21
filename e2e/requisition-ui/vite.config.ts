import { defineConfig } from "vite";
import path from "node:path";
import tailwindcss from "tailwindcss";
import autoprefixer from "autoprefixer";
const root = path.resolve(__dirname, "../..");
export default defineConfig({
  root: __dirname, envDir: false, publicDir: false,
  resolve: { alias: { "@": path.join(root, "src"), "next/link": path.join(__dirname, "link.tsx") } },
  oxc: { jsx: { runtime: "automatic" } },
  css: { postcss: { plugins: [tailwindcss({ config: path.join(root, "tailwind.config.ts") }), autoprefixer()] } },
  server: { host: "127.0.0.1", port: 3197, strictPort: true, fs: { allow: [root], deny: ["**/.env*", "**/.git/**", "**/.local-fixtures/**", "**/.local-frpe04/**"] } },
});

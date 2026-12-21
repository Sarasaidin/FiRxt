import { defineConfig } from "vite";
import path from "node:path";
export default defineConfig({ root: __dirname, envDir: false, publicDir: false,
  resolve: { alias: { "@": path.resolve(__dirname,"../../src") } },
  oxc: { jsx: { runtime: "automatic" } },
  server: { host:"127.0.0.1", port:3198, strictPort:true, fs:{ allow:[path.resolve(__dirname,"../..")],deny:["**/.env*","**/.git/**","**/.local-frpe04/**","**/.local-fixtures/**"] } },
});

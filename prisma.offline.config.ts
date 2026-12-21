// Offline validate/generate only; never use this configuration for database commands.
import { defineConfig } from "prisma/config";
process.env.DATABASE_URL = "postgresql://offline:offline@127.0.0.1:1/offline_never_connect";
export default defineConfig({
  schema: "prisma/schema.prisma",
  engine: "classic",
  datasource: { url: "postgresql://offline:offline@127.0.0.1:1/offline_never_connect" },
});

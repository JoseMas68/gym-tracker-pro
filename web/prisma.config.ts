import "dotenv/config";
import { defineConfig, env } from "prisma/config";

// Prisma 7: la URL del datasource vive aquí y no en schema.prisma.
export default defineConfig({
  schema: "./prisma/schema.prisma",
  datasource: { url: env("DATABASE_URL") },
});

import "dotenv/config";
import { defineConfig } from "prisma/config";

// Prisma 7: la URL del datasource vive aquí y no en schema.prisma.
// Este archivo solo lo usa la CLI (migraciones, studio). Con Neon las migraciones deben ir por la
// conexión directa (DATABASE_URL_UNPOOLED); la app en ejecución usa la agrupada (DATABASE_URL).
export default defineConfig({
  schema: "./prisma/schema.prisma",
  datasource: { url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "" },
});

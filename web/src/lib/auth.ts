import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { jwt } from "better-auth/plugins";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import { headers } from "next/headers";
import { prisma } from "./prisma";

const enProduccion = process.env.NODE_ENV === "production";
const compilando = process.env.NEXT_PHASE === "phase-production-build";

// En producción no se arranca con un secreto ausente o débil: firmaría las cookies de sesión con algo adivinable.
if (enProduccion && !compilando && (process.env.BETTER_AUTH_SECRET || "").length < 32) {
  throw new Error("BETTER_AUTH_SECRET debe tener al menos 32 caracteres en producción (openssl rand -base64 32).");
}

/** Correos que pueden registrarse (SIGNUP_ALLOWED_EMAILS, separados por comas). Vacío = cualquiera. */
const correosPermitidos = (process.env.SIGNUP_ALLOWED_EMAILS || "")
  .split(",")
  .map((x) => x.trim().toLowerCase())
  .filter(Boolean);

const urlApp = (process.env.BETTER_AUTH_URL || "http://localhost:3100").replace(/\/+$/, "");
/** Dirección del servidor MCP: es la que se pega en el asistente de IA y a la que quedan atados los accesos. */
export const URL_MCP = urlApp + "/api/mcp";
/** Lo que puede pedir un asistente. Ninguno permite tocar entrenos guardados ni la cuenta. */
export const PERMISO_LEER = "gym:leer";
export const PERMISO_PROPONER = "gym:proponer";

export const auth = betterAuth({
  telemetry: { enabled: false },
  appName: "Gym Tracker PRO",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    disableSignUp: process.env.DISABLE_SIGNUP === "true",
  },
  user: {
    // Borrar la cuenta exige la contraseña; las tablas de datos caen en cascada (onDelete: Cascade).
    deleteUser: { enabled: true },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          if (correosPermitidos.length && !correosPermitidos.includes(String(user.email).toLowerCase())) {
            throw new APIError("FORBIDDEN", { message: "Este correo no está autorizado para crear una cuenta." });
          }
        },
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 días: es una app de móvil para el gimnasio
    updateAge: 60 * 60 * 24,
  },
  // Límite de intentos guardado en la BD: sirve igual con una instancia que con varias (serverless).
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 3600, max: 5 },
      "/change-password": { window: 300, max: 5 },
      "/delete-user": { window: 300, max: 5 },
    },
  },
  advanced: { useSecureCookies: enProduccion },
  // /token daría un JWT de sesión firmado con la misma clave que los accesos del MCP: no se usa y se cierra.
  disabledPaths: ["/token"],
  plugins: [
    jwt({ disableSettingJwtHeader: true }),
    // Servidor OAuth para conectar asistentes de IA. No hay registro libre de aplicaciones: cada una se
    // identifica con su documento público (CIMD), que es como lo hace Claude.
    // Al compilar sin base de datos avisa de que no puede guardar `resources`: es normal, lo repite al arrancar.
    mcp({
      loginPage: "/login",
      consentPage: "/autorizar",
      resource: URL_MCP,
      // Con los permisos escritos: si faltan, el plugin guarda un nulo que Prisma no admite en una lista.
      resources: [{ identifier: URL_MCP, name: "Gym Tracker PRO", allowedScopes: ["offline_access", PERMISO_LEER, PERMISO_PROPONER] }],
      scopes: ["offline_access", PERMISO_LEER, PERMISO_PROPONER],
      accessTokenExpiresIn: 60 * 60,
      refreshTokenExpiresIn: 60 * 60 * 24 * 30,
      clientPrivileges: () => false, // nadie da de alta aplicaciones a mano desde su cuenta
    }),
    cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
    nextCookies(), // siempre el último
  ],
});

/** Sesión validada contra la BD, o null. */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}
/** Id del usuario de la sesión; lanza si no hay sesión. Úsalo en toda acción de servidor. */
export async function requireUserId(): Promise<string> {
  const s = await getSession();
  if (!s?.user?.id) throw new Error("No autorizado");
  return s.user.id;
}

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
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
  plugins: [nextCookies()],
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

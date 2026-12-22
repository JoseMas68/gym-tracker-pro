import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { prisma } from "./prisma";

export const auth = betterAuth({
  telemetry: { enabled: false },
  appName: "Gym Tracker PRO",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    disableSignUp: process.env.DISABLE_SIGNUP === "true",
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 días: es una app de móvil para el gimnasio
    updateAge: 60 * 60 * 24,
  },
  rateLimit: { enabled: true, window: 60, max: 30 },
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

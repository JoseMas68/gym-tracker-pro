import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: typeof window !== "undefined" ? window.location.origin : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3100",
  // Al entrar o autorizar desde un asistente de IA, reenvía la petición firmada que llega en la URL.
  plugins: [oauthProviderClient()],
});
export const { signIn, signUp, signOut } = authClient;

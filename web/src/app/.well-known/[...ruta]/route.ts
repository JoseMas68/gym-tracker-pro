// Metadatos públicos con los que un asistente de IA descubre cómo pedir permiso (RFC 8414 y RFC 9728).
// Los sirve Better Auth; aquí solo se le pasan las dos rutas que cuelgan de la raíz del dominio.
import { oauthProviderAuthServerMetadata } from "@better-auth/oauth-provider";
import { auth } from "@/lib/auth";

export const dynamic = "force-dynamic";
// Se crea con la primera petición: al compilar la imagen no hay base de datos a la que conectarse.
let servidorOAuth: ReturnType<typeof oauthProviderAuthServerMetadata> | undefined;

export function GET(req: Request) {
  const { pathname } = new URL(req.url);
  if (pathname === "/.well-known/oauth-authorization-server/api/auth") return (servidorOAuth ??= oauthProviderAuthServerMetadata(auth))(req);
  if (pathname === "/.well-known/oauth-protected-resource" || pathname === "/.well-known/oauth-protected-resource/api/mcp") return auth.handler(req);
  return new Response(null, { status: 404 });
}

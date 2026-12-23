// Proxy de Next 16 (antes «middleware»).
// 1) Corta pronto las peticiones sin cookie de sesión (la validación real se hace en el servidor con getSession).
// 2) Pone la Content-Security-Policy con un nonce nuevo por petición.
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

// /autorizar comprueba ella misma la sesión, para no perder la petición del asistente al pasar por /login.
const PUBLICAS = ["/login", "/signup", "/autorizar"];

function csp(nonce: string): string {
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    // Solo scripts propios con el nonce de esta petición; nada de scripts en línea ajenos.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    // React y Chart.js escriben estilos en atributos style: se permiten estilos en línea, no hojas externas.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    // Único contenido de terceros: los vídeos de técnica.
    "frame-src https://www.youtube-nocookie.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const publica = PUBLICAS.some((r) => pathname === r || pathname.startsWith(r + "/"));
  if (!publica && !getSessionCookie(request)) return NextResponse.redirect(new URL("/login", request.url));

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const politica = csp(nonce);
  const cabeceras = new Headers(request.headers);
  cabeceras.set("x-nonce", nonce);
  cabeceras.set("Content-Security-Policy", politica);
  const res = NextResponse.next({ request: { headers: cabeceras } });
  res.headers.set("Content-Security-Policy", politica);
  return res;
}

export const config = {
  // Todo menos la API (JSON, con sus propias protecciones), los metadatos OAuth públicos y los estáticos.
  matcher: ["/((?!api|\\.well-known|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};

// Proxy de Next 16 (antes «middleware»): corta pronto las peticiones sin cookie de sesión.
// Solo comprueba que la cookie existe; la validación real se hace en el servidor (getSession).
import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

const PUBLICAS = ["/login", "/signup", "/api/auth"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLICAS.some((r) => pathname === r || pathname.startsWith(r + "/"))) return NextResponse.next();
  if (!getSessionCookie(request)) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|ico|webmanifest)$).*)"] };

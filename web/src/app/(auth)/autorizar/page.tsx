import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { redirect } from "next/navigation";
import { auth, getSession, PERMISO_PROPONER } from "@/lib/auth";
import { aConsulta, type Consulta } from "@/lib/mcp/peticion";
import { prisma } from "@/lib/prisma";
import { Permisos } from "./permisos";

export const metadata = { title: "Conectar asistente" };

export default async function PaginaAutorizar({ searchParams }: { searchParams: Promise<Consulta> }) {
  const consulta = aConsulta(await searchParams),
    q = new URLSearchParams(consulta);
  // Nada de lo que se enseña sale de una URL sin firmar: evita que un enlace falso se haga pasar por otra aplicación.
  const { secret } = await auth.$context;
  const valida = await verifyOAuthQueryParams(consulta.slice(1), secret).catch(() => false);
  if (!valida)
    return (
      <div className="auth-wrap"><div className="card auth-card"><h1 className="section-title">Petición caducada</h1><p>Vuelve a tu asistente de IA y pulsa otra vez en conectar.</p></div></div>
    );
  const s = await getSession();
  if (!s) redirect("/login" + consulta);
  const cliente = await prisma.oauthClient.findUnique({ where: { clientId: q.get("client_id") || "" }, select: { name: true } });
  let destino = "";
  try {
    destino = new URL(q.get("redirect_uri") || "").host;
  } catch {}
  return <Permisos nombre={(cliente?.name || "Una aplicación").slice(0, 60)} destino={destino} correo={s.user.email} proponer={(q.get("scope") || "").split(" ").includes(PERMISO_PROPONER)} />;
}

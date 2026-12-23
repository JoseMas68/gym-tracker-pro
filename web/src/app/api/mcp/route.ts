// Servidor MCP: la puerta por la que un asistente de IA consulta entrenos y propone planes.
// 1) requireMcpAuth comprueba firma, caducidad y destinatario del acceso.
// 2) Aquí se comprueba además que la persona no haya retirado el permiso desde Cuenta.
import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { auth, PERMISO_LEER, PERMISO_PROPONER, URL_MCP } from "@/lib/auth";
import { permisosVigentes } from "@/lib/gym/repo";
import { crearServidor } from "@/lib/mcp/servidor";

export const dynamic = "force-dynamic";

export const POST = requireMcpAuth(
  auth,
  async (req, acceso) => {
    const userId = String(acceso.sub || ""),
      clientId = String(acceso.azp || "");
    const vigentes = userId && clientId ? await permisosVigentes(userId, clientId) : [];
    const delAcceso = String(acceso.scope || "").split(" ");
    if (!vigentes.includes(PERMISO_LEER)) {
      return Response.json(
        { jsonrpc: "2.0", error: { code: -32000, message: "La persona ha retirado el permiso a esta aplicación." }, id: null },
        { status: 401, headers: { "WWW-Authenticate": `Bearer error="invalid_token", resource_metadata="${new URL("/.well-known/oauth-protected-resource/api/mcp", URL_MCP)}"` } },
      );
    }
    const puedeProponer = vigentes.includes(PERMISO_PROPONER) && delAcceso.includes(PERMISO_PROPONER);
    return createMcpHandler(() => crearServidor(userId, puedeProponer), { maxRequestBodySize: 512 * 1024 }).fetch(req);
  },
  { resource: URL_MCP, requiredScopes: [PERMISO_LEER], challengeScopes: [PERMISO_LEER, PERMISO_PROPONER] },
);

const noAdmitido = () => new Response(null, { status: 405, headers: { Allow: "POST" } });
export { noAdmitido as GET, noAdmitido as DELETE };

import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/lib/auth";
import { aConsulta, esPeticionIA, type Consulta } from "@/lib/mcp/peticion";

export const metadata = { title: "Iniciar sesión" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Consulta> }) {
  const consulta = aConsulta(await searchParams),
    conectar = esPeticionIA(consulta);
  if (await getSession()) redirect(conectar ? "/api/auth/oauth2/authorize" + consulta : "/");
  return <AuthForm modo="login" registroAbierto={process.env.DISABLE_SIGNUP !== "true"} consulta={conectar ? consulta : ""} aviso={conectar ? "Entra para conectar tu asistente de IA. Después verás qué permisos pide." : undefined} />;
}

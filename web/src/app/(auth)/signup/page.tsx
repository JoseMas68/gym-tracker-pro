import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/lib/auth";
import { aConsulta, esPeticionIA, type Consulta } from "@/lib/mcp/peticion";

export const metadata = { title: "Crear cuenta" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<Consulta> }) {
  const consulta = aConsulta(await searchParams),
    conectar = esPeticionIA(consulta);
  if (await getSession()) redirect(conectar ? "/api/auth/oauth2/authorize" + consulta : "/");
  if (process.env.DISABLE_SIGNUP === "true") redirect("/login");
  return <AuthForm modo="signup" registroAbierto consulta={conectar ? consulta : ""} />;
}

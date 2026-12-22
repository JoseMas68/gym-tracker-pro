import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Iniciar sesión" };

export default async function LoginPage() {
  if (await getSession()) redirect("/");
  return <AuthForm modo="login" registroAbierto={process.env.DISABLE_SIGNUP !== "true"} />;
}

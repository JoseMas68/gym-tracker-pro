import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSession } from "@/lib/auth";

export const metadata = { title: "Crear cuenta" };

export default async function SignupPage() {
  if (await getSession()) redirect("/");
  if (process.env.DISABLE_SIGNUP === "true") redirect("/login");
  return <AuthForm modo="signup" registroAbierto />;
}

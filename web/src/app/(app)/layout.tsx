import { redirect } from "next/navigation";
import { cargarEstado } from "@/lib/gym/repo";
import { AppShell } from "@/components/shell";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/login");
  const inicial = await cargarEstado(s.user.id);
  return (
    <AppShell inicial={inicial} usuario={{ nombre: s.user.name, email: s.user.email }}>
      {children}
    </AppShell>
  );
}

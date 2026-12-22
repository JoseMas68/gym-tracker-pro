import type { Metadata, Viewport } from "next";
import { IconSprite } from "@/components/icons";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Gym Tracker PRO", template: "Gym Tracker PRO · %s" },
  description: "Registra tus entrenamientos, rutinas y progreso.",
  appleWebApp: { capable: true, title: "Gym Tracker", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0f1420", colorScheme: "dark light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body suppressHydrationWarning>
        <IconSprite />
        {children}
      </body>
    </html>
  );
}

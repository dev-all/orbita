import type { Metadata } from "next";
import { UnsavedChangesProvider } from "@/components/unsaved-changes";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Órbita · Cosas para compartir", template: "%s · Órbita" },
  description:
    "Una selección de bazar, mesa y pequeños detalles para tu casa. Desde San Miguel, Buenos Aires, a todo el país.",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es-AR" data-scroll-behavior="smooth">
      <body>
        <a href="#contenido" className="skip-link">
          Ir al contenido
        </a>
        <UnsavedChangesProvider>{children}</UnsavedChangesProvider>
      </body>
    </html>
  );
}

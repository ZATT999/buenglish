import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Source_Sans_3 } from "next/font/google";
import { Sky } from "@/components/Sky";
import "./globals.css";

// Una sola letra para todo: trae los símbolos fonéticos, que casi ninguna tiene completos.
// Los subconjuntos con esos símbolos se descargan solos cuando aparecen; aquí solo se adelanta el latino.
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font" });

const title = "Buenglish · El inglés como suena, en español";
const description = "Escribe una palabra, una frase o un texto en inglés: qué significa en español, cómo suena y qué tal lo pronuncias.";
export const metadata: Metadata = { title, description, applicationName: "Buenglish", appleWebApp: { title: "Buenglish" }, openGraph: { title, description, siteName: "Buenglish", locale: "es_CO", type: "website" } };
export const viewport: Viewport = { themeColor: "#000000", colorScheme: "dark" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={sans.variable}>
      <body>
        <Sky />
        {children}
      </body>
    </html>
  );
}

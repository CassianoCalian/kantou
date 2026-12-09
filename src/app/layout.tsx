import InstallApp from "@/components/layout/install-app";
import type { Metadata } from "next";
import { Geist, Cormorant_Garamond } from "next/font/google";
import "./globals.css";

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-interface",
});

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "KANTOU | Kantou, brilhou!",
  description:
    "Sua voz, seu momento, seu show. Descubra músicas, solte a voz e viva a experiência Kantou.",
  applicationName: "KANTOU",
  authors: [{ name: "Cassiano Calian" }],
  icons: {
    icon: "/kantou-icon.svg",
    apple: "/kantou-icon.svg"
  }
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${sans.variable} ${display.variable}`}>
      <body>{children}
        <InstallApp /></body>
    </html>
  );
}
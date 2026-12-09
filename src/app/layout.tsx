import InstallApp from "@/components/layout/install-app";
import type { Metadata } from "next";
import { Manrope, Montserrat } from "next/font/google";
import "./globals.css";
import "./luxury.css";
import "./premium.css";
import "./show.css";
import "./finale.css";

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-interface",
});

const display = Montserrat({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "KANTOU | Kantou, brilhou!",
  description:
    "Sua voz, seu momento, seu show. Descubra músicas, solte a voz e viva a experiência Kantou.",
  applicationName: "KANTOU",
  authors: [{ name: "Cassiano Calian" }],
  icons: {
    icon: "/kantou-192.png",
    apple: "/kantou-192.png"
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
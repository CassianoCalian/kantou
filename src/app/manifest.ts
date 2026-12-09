import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "KANTOU - Karaoke",
    short_name: "KANTOU",
    description: "Seu palco. Sua voz. Sua festa.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0C0B0E",
    theme_color: "#0C0B0E",
    lang: "pt-BR",
    icons: [
      {
        src: "/kantou-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/kantou-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any"
      },
      {
        src: "/kantou-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable"
      }
    ]
  };
}
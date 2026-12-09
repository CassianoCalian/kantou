"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type InstallEvent = Event & {
  prompt(): Promise<void>;
  userChoice: Promise<{
    outcome: "accepted" | "dismissed";
  }>;
};

export default function InstallApp() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (
      "serviceWorker" in navigator &&
      window.isSecureContext &&
      process.env.NODE_ENV === "production"
    ) {
      void navigator.serviceWorker.register("/sw.js")
        .catch(error => {
          console.warn("KANTOU PWA:", error);
        });
    }

    function beforeInstall(event: Event) {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    }

    function installed() {
      setPrompt(null);
    }

    window.addEventListener(
      "beforeinstallprompt",
      beforeInstall
    );

    window.addEventListener(
      "appinstalled",
      installed
    );

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        beforeInstall
      );

      window.removeEventListener(
        "appinstalled",
        installed
      );
    };
  }, []);

  async function install() {
    if (!prompt) return;

    try {
      await prompt.prompt();
      await prompt.userChoice;
    } finally {
      setPrompt(null);
    }
  }

  if (!prompt || dismissed) return null;

  return (
    <div className="kantou-install-banner">
      <Download size={22} />

      <div>
        <strong>Leve o KANTOU com voce.</strong>
        <small>Instale como aplicativo.</small>
      </div>

      <button onClick={() => void install()}>
        Instalar
      </button>

      <button
        aria-label="Fechar aviso"
        onClick={() => setDismissed(true)}
      >
        <X size={18} />
      </button>
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import {
  X,
  Play,
  Plus,
  LoaderCircle,
  Mic,
  Search
} from "lucide-react";

import type { KaraokeVideo } from "@/types/video";

type Props = {
  query: string;
  onClose: () => void;
};

export default function VideoPicker({
  query,
  onClose
}: Props) {
  const [videos, setVideos] = useState<KaraokeVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const params = new URLSearchParams({ q: query });

        const response = await fetch(
          `/api/videos/search?${params}`,
          { signal: controller.signal }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Não foi possível buscar vídeos."
          );
        }

        if (!controller.signal.aborted) {
          setVideos(data.videos || []);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Pesquisa indisponível."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => controller.abort();
  }, [query, attempt]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKey);

    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  function select(video: KaraokeVideo, play: boolean) {
    window.dispatchEvent(
      new CustomEvent("kantou:video-selected", {
        detail: {
          videoId: video.id,
          title: video.title,
          play
        }
      })
    );

    onClose();
  }

  return (
    <div className="kantou-picker-overlay">
      <section
        className="kantou-picker"
        role="dialog"
        aria-modal="true"
        aria-label="Escolher versão de karaokê"
      >
        <header className="kantou-picker-header">
          <div>
            <span className="eyebrow">KANTOU PLAYER</span>
            <h2>Escolha sua versão</h2>
            <p>{query}</p>
          </div>

          <button
            autoFocus
            onClick={onClose}
            aria-label="Fechar seleção"
          >
            <X size={24} />
          </button>
        </header>

        {loading && (
          <div className="catalog-feedback" role="status">
            <LoaderCircle
              className="catalog-spinner"
              size={34}
            />
            <p>Encontrando versões de karaokê...</p>
          </div>
        )}

        {error && (
          <div className="catalog-feedback" role="alert">
            <p>{error}</p>
            <button
              className="outline-button"
              onClick={() => {
                setError("");
                setLoading(true);
                setAttempt(previous => previous + 1);
              }}
            >
              Tentar novamente
            </button>
          </div>
        )}

        {!loading && !error && videos.length === 0 && (
          <div className="catalog-feedback">
            <Search size={30} />
            <p>Nenhuma versão incorporável encontrada.</p>
          </div>
        )}

        <div className="kantou-video-list">
          {videos.map(video => (
            <article
              className="kantou-video-card"
              key={video.id}
            >
              <div
                className="kantou-video-thumbnail"
                style={{
                  backgroundImage: `url("${video.thumbnail}")`
                }}
              >
                <span>{video.duration}</span>
              </div>

              <div className="kantou-video-info">
                <h3>{video.title}</h3>
                <p>{video.channel}</p>

                <div className="kantou-video-actions">
                  <button
                    className="gold-button"
                    onClick={() => select(video, true)}
                  >
                    <Play size={15} />
                    Cantar agora
                  </button>

                  <button
                    className="outline-button"
                    onClick={() => select(video, false)}
                  >
                    <Plus size={16} />
                    Fila
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>

        <footer className="kantou-picker-footer">
          <Mic size={15} />
          Vídeos fornecidos pelo YouTube.
          A disponibilidade pode variar.
        </footer>
      </section>
    </div>
  );
}
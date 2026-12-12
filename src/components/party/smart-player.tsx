"use client";

import { useEffect, useRef, useState } from "react";

type YTPlayer = {
  destroy(): void;
  playVideo(): void;
  pauseVideo(): void;
  unMute(): void;
  setVolume(volume: number): void;
  getPlayerState(): number;
  getCurrentTime(): number;
  getDuration(): number;
};

type YTApi = {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady: (event: { target: YTPlayer }) => void;
        onStateChange: (event: { data: number }) => void;
        onAutoplayBlocked: () => void;
        onError: (event: { data: number }) => void;
      };
    }
  ) => YTPlayer;
};

type YTWindow = Window & {
  YT?: YTApi;
};

let loading: Promise<YTApi> | null = null;

function loadYouTube(): Promise<YTApi> {
  const win = window as YTWindow;

  if (win.YT?.Player) {
    return Promise.resolve(win.YT);
  }

  if (!loading) {
    loading = new Promise<YTApi>((resolve, reject) => {
      if (!document.querySelector(
        'script[src="https://www.youtube.com/iframe_api"]'
      )) {
        const script = document.createElement("script");
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }

      const started = Date.now();

      const timer = window.setInterval(() => {
        if (win.YT?.Player) {
          window.clearInterval(timer);
          resolve(win.YT);
        } else if (Date.now() - started > 15000) {
          window.clearInterval(timer);
          reject(new Error("Player indisponivel."));
        }
      }, 100);
    }).catch(error => {
      loading = null;
      throw error;
    });
  }

  return loading;
}

type Props = {
  videoId: string;
  title: string;
  singer: string;
  delay: number;
  onEnded: () => void;
  onPlaybackState?: (playing: boolean) => void;
};

export default function SmartPlayer({
  videoId,
  title,
  singer,
  delay,
  onEnded,
  onPlaybackState
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const callback = useRef(onEnded);
  const playbackCallback = useRef(onPlaybackState);

  useEffect(() => {
    playbackCallback.current = onPlaybackState;
  }, [onPlaybackState]);
  const [remaining, setRemaining] = useState(delay);
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    callback.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    if (remaining <= 0) return;

    const timer = window.setTimeout(() => {
      setRemaining(value => Math.max(0, value - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [remaining]);

  useEffect(() => {
    let disposed = false;
    let ended = false;
    let hasPlayed = false;

    function finishPlayback() {
      if (disposed || ended) return;
      ended = true;
      console.info("[KANTOU] Musica finalizada");
      callback.current();
    }
    let player: YTPlayer | undefined;

    const parent = container.current;

    if (!parent) return;

    const element = document.createElement("div");
    parent.appendChild(element);

    void loadYouTube().then(api => {
      if (disposed) return;

      player = new api.Player(element, {
        videoId,
        host: "https://www.youtube-nocookie.com",
        playerVars: {
          autoplay: 0,
          playsinline: 1,
          controls: 1,
          rel: 0,
          origin: window.location.origin
        },
        events: {
          onReady: event => {
            if (disposed) return;

            playerRef.current = event.target;
            setReady(true);
          },

          onStateChange: event => {
            if (disposed) return;

            playbackCallback.current?.(event.data === 1);

            if (event.data === 1) {
              hasPlayed = true;
              setBlocked(false);
            }

            if (event.data === 0) finishPlayback();
          },

          onAutoplayBlocked: () => {
            if (!disposed) setBlocked(true);
          },

          onError: event => {
            if (!disposed) {
              setError(
                `Video indisponivel (codigo ${event.data}).`
              );
            }
          }
        }
      });

      const iframe = parent.querySelector("iframe");

      if (iframe) {
        iframe.setAttribute(
          "allow",
          "autoplay; encrypted-media; fullscreen; picture-in-picture"
        );

        iframe.setAttribute("allowfullscreen", "");
      }
    }).catch(() => {
      if (!disposed) {
        setError("Nao foi possivel carregar o player.");
      }
    });

    const endMonitor = window.setInterval(() => {
      if (disposed || ended || !playerRef.current) return;

      try {
        const state = playerRef.current.getPlayerState();

        if (state === 1) hasPlayed = true;

        const duration = playerRef.current.getDuration();
        const position = playerRef.current.getCurrentTime();

        const reachedEnd =
          duration > 0 &&
          position >= duration - 0.35 &&
          state !== 1 &&
          state !== 3;

        if (hasPlayed && (state === 0 || reachedEnd)) {
          finishPlayback();
        }
      } catch {
        // Player ainda indisponivel.
      }
    }, 500);

    return () => {
      disposed = true;
      window.clearInterval(endMonitor);
      playbackCallback.current?.(false);
      playerRef.current = null;

      try {
        player?.destroy();
      } catch {
        // Player already removed.
      }

      element.remove();
    };
  }, [videoId]);

  useEffect(() => {
    if (!ready || remaining > 0) return;

    const player = playerRef.current;

    if (!player) return;

    player.unMute();
    player.setVolume(100);
    player.playVideo();

    const timer = window.setTimeout(() => {
      try {
        const state = player.getPlayerState();

        if (state === -1 || state === 5) {
          setBlocked(true);
        }
      } catch {
        // Player unavailable.
      }
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [ready, remaining]);

  function startPlayback() {
    const player = playerRef.current;

    if (!player) return;

    setBlocked(false);
    player.unMute();
    player.setVolume(100);
    player.playVideo();
  }

  return (
    <div className="party-smart-player">
      <div
        ref={container}
        className="party-youtube"
      />

      {remaining > 0 && !error && (
        <div className="party-countdown party-countdown-overlay">
          <span>PREPARE-SE PARA CANTAR</span>
          <strong>{remaining}</strong>
          <h2>{title}</h2>
          <p>{singer}, o palco e seu!</p>
        </div>
      )}

      {remaining === 0 && !ready && !error && (
        <div className="party-countdown party-countdown-overlay">
          <span>PREPARANDO O PALCO</span>
          <h2>{title}</h2>
          <p>Carregando musica...</p>
        </div>
      )}

      {remaining === 0 && blocked && !error && (
        <div className="party-autoplay-notice">
          <button
            type="button"
            onClick={startPlayback}
          >
            &#9654; Iniciar apresentacao
          </button>

          <small>
            O navegador solicitou permissao para reproduzir o audio.
          </small>
        </div>
      )}

      {error && (
        <div className="party-player-error">
          <p>{error}</p>
          <p>Escolha outra versao ou avance a fila.</p>
          <a
            href={`https://www.youtube.com/watch?v=${videoId}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir no YouTube
          </a>
        </div>
      )}
    </div>
  );
}
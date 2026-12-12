"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Maximize, Monitor } from "lucide-react";
import SmartPlayer from "./smart-player";
import StageInterlude from "./stage-interlude";
import ShowResult, { type ShowResultData } from "./show-result";
import { ensureSession } from "@/lib/supabase-browser";
import type { Database } from "@/types/database";

type Snapshot = Database["public"]["Functions"]["kantou_stage_status"]["Returns"] & {
  result?: ShowResultData | null;
};

type StageSession = {
  room_id: string;
  device_id: string;
};

const storageKey = "kantou-stage-session-v1";

export default function StageScreen() {
  const [session, setSession] = useState<StageSession | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [token, setToken] = useState("");
  const [name, setName] = useState("Televisao principal");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [connected, setConnected] = useState(false);
  const [hasLock, setHasLock] = useState(false);

  const screen = useRef<HTMLElement>(null);
  const events = useRef<Promise<void>>(Promise.resolve());
  const ended = useRef<string | null>(null);
  const pendingEnd = useRef<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const params = new URLSearchParams(
          window.location.hash.slice(1)
        );

        const incoming = params.get("token");

        if (incoming) {
          setToken(incoming);

          if (params.get("mode") === "hdmi") {
            setName("Palco HDMI");
          }
        } else {
          const saved = localStorage.getItem(storageKey);

          if (saved) {
            setSession(JSON.parse(saved));
          }
        }
      } catch {
        setMessage("Sessao anterior indisponivel.");
      } finally {
        setReady(true);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!session) return;

    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    let release: (() => void) | undefined;

    if (navigator.locks) {
      void navigator.locks.request(
        `kantou-stage-${session.room_id}`,
        { ifAvailable: true },
        async lock => {
          if (disposed) return;

          if (!lock) {
            setMessage("Este palco ja esta aberto em outra janela.");
            return;
          }

          setHasLock(true);

          await new Promise<void>(resolve => {
            release = resolve;
          });
        }
      ).catch(() => {
        if (!disposed) {
          setMessage("Nao foi possivel reservar o palco.");
        }
      });
    } else {
      timer = setTimeout(() => {
        if (!disposed) setHasLock(true);
      }, 0);
    }

    return () => {
      disposed = true;
      clearTimeout(timer);
      release?.();
    };
  }, [session]);

  useEffect(() => {
    if (!session || !hasLock) return;

    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const client = await ensureSession();

        const result = await client.rpc(
          "kantou_stage_status",
          { p_room_id: session!.room_id }
        );

        if (result.error || !result.data) {
          throw result.error ?? new Error("Palco indisponivel.");
        }

        if (disposed) return;

        const data = result.data;

        if (
          pendingEnd.current &&
          data.stage_active &&
          data.playback.queue_id === pendingEnd.current &&
          data.playback.state !== "ended"
        ) {
          const queueId = pendingEnd.current;

          const saved = await client.rpc(
            "kantou_stage_event",
            {
              p_room_id: session!.room_id,
              p_queue_id: queueId,
              p_state: "ended"
            }
          );

          if (!saved.error && saved.data) {
            pendingEnd.current = null;
          }
        } else if (
          data.playback.queue_id !== pendingEnd.current ||
          data.playback.state === "ended"
        ) {
          pendingEnd.current = null;
        }

        if (!disposed) {
          setSnapshot(data);
          setConnected(true);
        }
      } catch {
        if (!disposed) {
          setConnected(false);
        }
      } finally {
        if (!disposed) timer = setTimeout(poll, 2000);
      }
    }

    void poll();

    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [session, hasLock]);

  async function pair() {
    if (busy || !token.trim() || !name.trim()) return;

    setBusy(true);

    try {
      const client = await ensureSession();

      const result = await client.rpc(
        "kantou_pair_stage",
        {
          p_token: token.trim(),
          p_device_name: name.trim()
        }
      );

      if (result.error || !result.data) {
        throw result.error ?? new Error("Convite invalido.");
      }

      localStorage.setItem(
        storageKey,
        JSON.stringify(result.data)
      );

      window.history.replaceState(null, "", "/stage");

      setHasLock(false);
      setSession(result.data);
      setMessage("");
    } catch {
      setMessage("Convite invalido, utilizado ou expirado.");
    } finally {
      setBusy(false);
    }
  }

  function report(
    queueId: string,
    state: "playing" | "paused" | "ended"
  ) {
    if (!session) return;

    if (state === "ended") {
      ended.current = queueId;
      pendingEnd.current = queueId;
    } else if (ended.current === queueId) {
      return;
    }

    const roomId = session.room_id;

    events.current = events.current.catch(() => {}).then(async () => {
      const client = await ensureSession();

      const result = await client.rpc(
        "kantou_stage_event",
        {
          p_room_id: roomId,
          p_queue_id: queueId,
          p_state: state
        }
      );

      if (result.error) throw result.error;

      if (state === "ended" && result.data) {
        pendingEnd.current = null;
      }
    }).catch(() => {
      setMessage("Sincronizacao interrompida. Reconectando...");
    });
  }

  function reset() {
    localStorage.removeItem(storageKey);
    setSession(null);
    setSnapshot(null);
    setHasLock(false);
    setConnected(false);
    setToken("");
    setMessage("");
    ended.current = null;
    pendingEnd.current = null;
  }

  const current = snapshot?.current;
  const [dismissedResult, setDismissedResult] = useState<string | null>(null);
  const finale = snapshot?.result;

  const active = Boolean(
    hasLock &&
    connected &&
    snapshot?.stage_active &&
    snapshot.status === "active"
  );

  return (
    <main className="kantou-stage-screen" ref={screen}>
      <header className="kantou-stage-top">
        <div className="party-brand">
          KANTOU<span> STAGE</span>
        </div>

        <div className="kantou-stage-actions">
          {session && (
            <span>{connected ? "Conectado" : "Reconectando"}</span>
          )}

          <button
            className="party-outline"
            onClick={() => {
              void screen.current?.requestFullscreen()
                .catch(() => setMessage("Use F11 para tela cheia."));
            }}
          >
            <Maximize size={18} /> Tela cheia
          </button>
        </div>
      </header>

      {!ready ? (
        <div className="kantou-stage-idle">Carregando...</div>
      ) : !session ? (
        <section className="party-card kantou-stage-entry">
          <Monitor size={44} />
          <span className="party-eyebrow">PALCO PRIVADO</span>
          <h1>Conecte seu palco.</h1>

          <form onSubmit={event => {
            event.preventDefault();
            void pair();
          }}>
            <label>Nome da tela</label>

            <input
              required
              maxLength={80}
              value={name}
              onChange={event => setName(event.target.value)}
            />

            <label>Codigo de pareamento</label>

            <input
              required
              value={token}
              onChange={event => setToken(event.target.value)}
            />

            <button className="party-gold" disabled={busy}>
              {busy ? "Conectando..." : "Conectar palco"}
            </button>
          </form>
        </section>
      ) : active && finale && dismissedResult !== finale.queueId ? (
        <ShowResult
          key={finale.queueId}
          result={finale}
          onClose={() => setDismissedResult(finale.queueId)}
        />
      ) : active && current &&
          snapshot?.playback.state === "ended" ? (
        <StageInterlude
          title={current.title}
          singer={current.singer}
        />
      ) : active && current &&
          snapshot?.playback.state !== "ended" ? (
        <section className="kantou-stage-live">
          <div className="kantou-stage-song">
            <span>AGORA NO PALCO</span>
            <h1>{current.title}</h1>
            <p>{current.singer}</p>
          </div>

          <div className="kantou-stage-video">
            <SmartPlayer
              key={current.id}
              videoId={current.video_id}
              title={current.title}
              singer={current.singer}
              delay={snapshot.countdown_seconds}
              onPlaybackState={playing => {
                report(current.id, playing ? "playing" : "paused");
              }}
              onEnded={() => report(current.id, "ended")}
            />
          </div>
        </section>
      ) : (
        <section className="kantou-stage-idle">
          <Mic size={80} />

          <span className="party-eyebrow">
            {snapshot?.room_name ?? "KANTOU LIVE"}
          </span>

          <h1>
            {snapshot?.status === "closed"
              ? "Obrigado por cantar!"
              : !connected
                ? "Aguardando conexao."
                : !snapshot?.stage_active
                  ? "Palco conectado."
                  : "O palco espera por voce."}
          </h1>

          <p>
            {!active
              ? "Selecione este palco na central da festa."
              : "Aguardando a proxima apresentacao."}
          </p>

          {!active && (
            <button className="party-outline" onClick={reset}>
              Trocar pareamento
            </button>
          )}
        </section>
      )}

      {message && (
        <p className="kantou-stage-notice" role="status">
          {message}
        </p>
      )}

      <footer className="party-footer">
        Desenvolvido por Cassiano Calian
      </footer>
    </main>
  );
}
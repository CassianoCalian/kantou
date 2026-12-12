"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand/brand";
import {
  Users, Mic, Music, Search, Plus, Play,
  X, ArrowLeft, Copy, Monitor, LogOut, Wifi
} from "lucide-react";
import QRCode from "qrcode";
import SmartPlayer from "./smart-player";
import ShowResult, { type ShowResultData } from "./show-result";
import PhotoBooth from "./photo-booth";
import { unlockShowAudio } from "./show-sounds";
import PartyCatalog from "./party-catalog";
import StageManager from "./stage-manager";
import VoiceLab from "./voice-lab";
import PartyHistory from "./party-history";
import { voiceSession } from "@/lib/voice/session";

import { ensureSession, getSupabase } from "@/lib/supabase-browser";
import type {
  PartySession, PartyRoom, PartyMember,
  PartySong, PartyPlayback
} from "@/types/party";
import type { KaraokeVideo } from "@/types/video";

const storageKey = "kantou-party-session-v1";

export default function Party() {
  const [session, setSession] = useState<PartySession | null>(null);
  const [room, setRoom] = useState<PartyRoom | null>(null);
  const [members, setMembers] = useState<PartyMember[]>([]);
  const [queue, setQueue] = useState<PartySong[]>([]);
  const [playback, setPlayback] = useState<PartyPlayback | null>(null);

  const [name, setName] = useState("");
  const [roomName, setRoomName] = useState("Minha festa");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<"create" | "join">("create");
  const [query, setQuery] = useState("");
  const [videos, setVideos] = useState<KaraokeVideo[]>([]);
  const [qr, setQr] = useState("");
  const [invite, setInvite] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingFinish, setPendingFinish] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [connected, setConnected] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [tvMode, setTvMode] = useState(false);
  const [showResult, setShowResult] = useState<ShowResultData | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = session?.role === "host";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const incoming = new URLSearchParams(
          window.location.search
        ).get("code");

        if (window.matchMedia("(max-width: 760px)").matches || new URLSearchParams(window.location.search).has("join")) setMode("join");
        if (incoming) {
          setCode(incoming.toUpperCase());
          setMode("join");
        }

        const saved = localStorage.getItem(storageKey);

        if (saved) {
          const parsed = JSON.parse(saved) as PartySession;

          if (
            parsed.room_id &&
            parsed.member_id &&
            parsed.code &&
            (!incoming ||
              incoming.toUpperCase() === parsed.code)
          ) {
            setSession(parsed);
          }
        }
      } catch {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // Storage may be unavailable.
        }
      } finally {
        setReady(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const refresh = useCallback(async () => {
    if (!session) return;

    const supabase = await ensureSession();

    const results = await Promise.all([
      supabase.from("rooms")
        .select("id,name,code,status,fair_queue,auto_advance,countdown_seconds,voice_enabled,ranking_enabled,results_seconds,stage_device_id")
        .eq("id", session.room_id)
        .maybeSingle(),

      supabase.from("room_members")
        .select("id,display_name,role,active")
        .eq("room_id", session.room_id)
        .eq("active", true),

      supabase.from("room_queue")
        .select("id,member_id,song_title,artist,video_id,position,sort_order,status")
        .eq("room_id", session.room_id)
        .in("status", ["waiting", "playing"])
        .order("position"),

      supabase.from("room_playback")
        .select("queue_id,state,stage_confirmed")
        .eq("room_id", session.room_id)
        .maybeSingle()
    ]);

    const failed = results.find(result => result.error);

    if (failed?.error) {
      const tables = [
        "rooms",
        "room_members",
        "room_queue",
        "room_playback"
      ];

      const index = results.findIndex(result => result.error);

      throw new Error(
        `${tables[index]}: ${failed.error.message} (${failed.error.code})`
      );
    }

    if (!results[0].data) {
      throw new Error("Sala indisponível para esta sessão.");
    }

    setRoom(results[0].data as PartyRoom);
    setMembers((results[1].data || []) as PartyMember[]);
    setQueue((results[2].data || []) as PartySong[]);
    setPlayback(results[3].data ?? null);
  }, [session]);

  useEffect(() => {
    if (!session) return;

    let disposed = false;
    let channel: ReturnType<ReturnType<typeof getSupabase>["channel"]> | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function update() {
      if (disposed) return;

      if (timer) clearTimeout(timer);

      timer = setTimeout(() => {
        void refresh().then(() => {
          if (!disposed) {
            setError(previous =>
              previous.startsWith("Falha na sala:")
                ? ""
                : previous
            );
          }
        }).catch((err: unknown) => {
          const detail = err instanceof Error
            ? err.message
            : "Falha desconhecida";

          if (!disposed) {
            setError(`Falha na sala: ${detail}`);
          }
        });
      }, 180);
    }

    async function connect() {
      try {
        const supabase = await ensureSession();

        if (disposed) return;

        channel = supabase.channel(`party:${session!.room_id}`);

        for (const table of [
          "rooms", "room_members", "room_queue", "room_playback"
        ]) {
          channel.on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table,
              filter: table === "rooms"
                ? `id=eq.${session!.room_id}`
                : `room_id=eq.${session!.room_id}`
            },
            update
          );
        }

        channel.subscribe(status => {
          if (disposed) return;

          setConnected(status === "SUBSCRIBED");

          if (status === "SUBSCRIBED") update();
        });

        update();
      } catch {
        if (!disposed) setError("Falha ao conectar à sala.");
      }
    }

    void connect();

    const interval = setInterval(update, 12000);

    return () => {
      disposed = true;

      if (timer) clearTimeout(timer);

      clearInterval(interval);

      if (channel) {
        void getSupabase().removeChannel(channel);
      }
    };
  }, [session, refresh]);

  useEffect(() => {
    if (!session) return;

    let disposed = false;

    const url = new URL("/party", window.location.origin);
    url.searchParams.set("code", session.code);

    void QRCode.toDataURL(url.toString(), {
      width: 240,
      margin: 2,
      color: {
        dark: "#151218",
        light: "#F6F0E7"
      }
    }).then(image => {
      if (!disposed) {
        setInvite(url.toString());
        setQr(image);
      }
    }).catch(() => {
      if (!disposed) setError("QR Code indisponível.");
    });

    return () => {
      disposed = true;
    };
  }, [session]);

  async function enter() {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const supabase = await ensureSession();

      const result = mode === "create"
        ? await supabase.rpc("kantou_create_room", {
            p_name: roomName.trim(),
            p_display_name: name.trim()
          })
        : await supabase.rpc("kantou_join_room", {
            p_code: code.trim().toUpperCase(),
            p_display_name: name.trim()
          });

      if (result.error) throw result.error;

      const next = result.data as PartySession;

      localStorage.setItem(storageKey, JSON.stringify(next));
      setSession(next);
    } catch (err) {
      setError(
        (err as { message?: string }).message ||
        "Não foi possível entrar na sala."
      );
    } finally {
      setBusy(false);
    }
  }

  async function search(value = query) {
    if (searching || value.trim().length < 2) return;

    setSearching(true);
    setError("");
    setVideos([]);

    try {
      const params = new URLSearchParams({
        q: value.trim().slice(0, 180)
      });

      const response = await fetch(
        `/api/videos/search?${params}`
      );

      const data = await response.json();

      if (!response.ok) throw new Error(data.error);

      setVideos(data.videos || []);

      if (!data.videos?.length) {
        setMessage("Nenhuma versão encontrada.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Pesquisa indisponível."
      );
    } finally {
      setSearching(false);
    }
  }

  async function command(
    action: "kantou_add_song" | "kantou_remove_song" |
      "kantou_next_song" | "kantou_close_room" |
      "kantou_settings" | "kantou_move_song" |
      "kantou_kick_member",
    args: Record<string, unknown>,
    success: string
  ) {
    if (busy || !session) return;

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const supabase = await ensureSession();

      const roomId = session.room_id;

      const completedQueue =
        action === "kantou_next_song" &&
        !args.p_skipped &&
        typeof args.p_expected_queue_id === "string"
          ? args.p_expected_queue_id
          : null;

      const voiceResult = completedQueue
        ? voiceSession.finish(completedQueue)
        : null;

      const result = await (async () => {
        switch (action) {
          case "kantou_add_song":
            return supabase.rpc("kantou_add_song", {
              p_room_id: roomId,
              p_title: String(args.p_title ?? ""),
              p_artist: String(args.p_artist ?? ""),
              p_video_id: String(args.p_video_id ?? "")
            });

          case "kantou_remove_song":
            return supabase.rpc("kantou_remove_song", {
              p_room_id: roomId,
              p_queue_id: String(args.p_queue_id ?? "")
            });

          case "kantou_next_song":
            return supabase.rpc("kantou_next_song", {
              p_room_id: roomId,
              p_expected_queue_id:
                typeof args.p_expected_queue_id === "string"
                  ? args.p_expected_queue_id
                  : null,
              p_skipped: Boolean(args.p_skipped)
            });

          case "kantou_settings":
            return supabase.rpc("kantou_settings", {
              p_room_id: roomId,
              p_fair_queue: Boolean(args.p_fair_queue),
              p_auto_advance: Boolean(args.p_auto_advance),
              p_countdown_seconds: Number(args.p_countdown_seconds)
            });

          case "kantou_move_song":
            return supabase.rpc("kantou_move_song", {
              p_room_id: roomId,
              p_queue_id: String(args.p_queue_id),
              p_direction: Number(args.p_direction)
            });

          case "kantou_kick_member":
            return supabase.rpc("kantou_kick_member", {
              p_room_id: roomId,
              p_member_id: String(args.p_member_id)
            });

          case "kantou_close_room":
            return supabase.rpc("kantou_close_room", {
              p_room_id: roomId
            });
        }
      })();

      const { data, error } = result;

      if (error) throw error;

      if (data === false) {
        throw new Error("Operação não permitida ou já realizada.");
      }

      let analysisMessage = "";
      let scoreSaved = false;

      if (
        completedQueue &&
        voiceResult &&
        voiceResult.stability !== null
      ) {
        try {
          const performanceResult = await supabase
            .from("performances")
            .select("id")
            .eq("room_id", roomId)
            .eq("queue_id", completedQueue)
            .maybeSingle();

          if (performanceResult.error) {
            throw performanceResult.error;
          }

          if (performanceResult.data) {
            const saved = await supabase.rpc(
              "kantou_save_voice_analysis",
              {
                p_room_id: roomId,
                p_performance_id: performanceResult.data.id,
                p_stability_score: voiceResult.stability,
                p_voiced_seconds: voiceResult.voicedSeconds,
                p_sample_count: voiceResult.sampleCount
              }
            );

            if (saved.error) throw saved.error;

            scoreSaved = saved.data === true;
          }
        } catch {
          scoreSaved = false;
        }

        analysisMessage = scoreSaved
          ? ` Estabilidade vocal: ${voiceResult.stability}%.`
          : " A música avançou, mas a análise não foi salva.";
      }

      if (action === "kantou_next_song") {
        if (typeof args.p_expected_queue_id === "string") {
          voiceSession.reset(args.p_expected_queue_id);
        }
      }

      if (completedQueue) {
        const finished = queue.find(song => song.id === completedQueue);

        if (finished) {
          const historyResult = await supabase.rpc(
            "kantou_history",
            { p_room_id: roomId }
          );

          const recorded = historyResult.data?.find(
            item =>
              item.song_title === finished.song_title &&
              item.member_id === finished.member_id &&
              item.status === "completed"
          );
          setShowResult({
            queueId: completedQueue,
            title: finished.song_title,
            singer: members.find(member => member.id === finished.member_id)?.display_name || "Participante",
            score: recorded?.final_score ?? null,
            method: recorded?.evaluation_method ?? null,
            saved: recorded?.final_score != null
          });
        }
      }

      setMessage(success + analysisMessage);

      await refresh();
    } catch (err) {
      setError(
        (err as { message?: string }).message ||
        "Não foi possível concluir a operação."
      );
    } finally {
      setBusy(false);
    }
  }

  function add(video: KaraokeVideo) {
    void command(
      "kantou_add_song",
      {
        p_title: video.title.slice(0, 250),
        p_artist: "",
        p_video_id: video.id
      },
      "Sua música foi adicionada à fila!"
    );
  }

  useEffect(() => {
    if (!showResult) return;
    const timer = window.setTimeout(
      () => setShowResult(null),
      Math.max(room?.results_seconds ?? 8, 8) * 1000
    );
    return () => window.clearTimeout(timer);
  }, [showResult, room?.results_seconds]);

  useEffect(() => {
    if (!pendingFinish || busy || !session || !host) return;

    if (playback?.queue_id !== pendingFinish) {
      setPendingFinish(null);
      return;
    }

    setPendingFinish(null);

    console.info("[KANTOU] Registrando resultado:", pendingFinish);

    void command(
      "kantou_next_song",
      {
        p_expected_queue_id: pendingFinish,
        p_skipped: false
      },
      "Apresentacao concluida."
    );
  });

  function next(skipped: boolean) {
    void command(
      "kantou_next_song",
      {
        p_expected_queue_id: playback?.queue_id || null,
        p_skipped: skipped
      },
      "Palco atualizado."
    );
  }

  useEffect(() => {
    if (!host || !room?.stage_device_id) return;

    if (playback?.queue_id) {
      voiceSession.playback(
        playback.queue_id,
        Boolean(
          playback.stage_confirmed &&
          playback.state === "playing"
        )
      );
    }
  }, [
    host,
    room?.stage_device_id,
    playback?.queue_id,
    playback?.stage_confirmed,
    playback?.state
  ]);

  useEffect(() => {
    if (
      !host ||
      !room?.stage_device_id ||
      room.status !== "active" ||
      !playback?.queue_id ||
      playback.state !== "ended" ||
      busy
    ) return;

    const timer = setTimeout(() => {
      next(false);
    }, 1000);

    return () => clearTimeout(timer);
  });

  async function leave() {
    if (session && !host && room?.status !== "closed") {
      try {
        const supabase = await ensureSession();
        const result = await supabase.rpc("kantou_leave_room", {
          p_room_id: session.room_id
        });

        if (result.error) throw result.error;
      } catch {
        setError("Nao foi possivel sair da sala.");
        return;
      }
    }

    setTvMode(false);
    localStorage.removeItem(storageKey);
    setSession(null);
    setRoom(null);
    setQueue([]);
    setMembers([]);
    setPlayback(null);
    setShowResult(null);
    voiceSession.reset();
    setConnected(false);
    setMessage("");
    setError("");
  }

  const current = queue.find(
    song => song.id === playback?.queue_id
  );

  const waiting = queue
    .filter(song => song.status === "waiting")
    .sort((a, b) =>
      (a.sort_order ?? a.position) -
      (b.sort_order ?? b.position) ||
      a.id.localeCompare(b.id)
    );

  const upcoming = room?.fair_queue && current
    ? waiting.find(song => song.member_id !== current.member_id)
      ?? waiting[0]
    : waiting[0];

  function updateSettings(values: {
    fair_queue?: boolean;
    auto_advance?: boolean;
    countdown_seconds?: number;
  }) {
    if (!room) return;

    void command("kantou_settings", {
      p_fair_queue: values.fair_queue ?? room.fair_queue,
      p_auto_advance: values.auto_advance ?? room.auto_advance,
      p_countdown_seconds:
        values.countdown_seconds ?? room.countdown_seconds
    }, "Configuracoes atualizadas.");
  }

  function singer(id: string) {
    return members.find(member => member.id === id)
      ?.display_name || "Participante";
  }

  return (
    <main onPointerDownCapture={() => { if (host) void unlockShowAudio(); }} className={"party-shell" + (tvMode ? " party-tv-mode" : "") + (session && !host ? " party-guest" : "")}>
      <header className="party-header">
        <Link href="/" className="party-back">
          <ArrowLeft size={18} /> Início
        </Link>

        <Brand />

        {session && (
          <span className="party-connection">
            <Wifi size={15} />
            {connected ? "Conectado" : "Reconectando"}
          </span>
        )}
      </header>

      {!ready ? (
        <p>Carregando...</p>
      ) : !session ? (
        <section className="party-entry party-card">
          <Mic size={42} />
          <span className="party-eyebrow">KANTOU PARTY</span>
          <h1>O palco é de todos.</h1>
          <p>Crie sua festa ou entre em uma sala pelo celular.</p>

          <div className="party-tabs">
            <button
              className={mode === "create" ? "selected" : ""}
              onClick={() => setMode("create")}
            >
              Criar sala
            </button>
            <button
              className={mode === "join" ? "selected" : ""}
              onClick={() => setMode("join")}
            >
              Entrar na sala
            </button>
          </div>

          <form onSubmit={event => {
            event.preventDefault();
            void enter();
          }}>
            <label>Seu nome</label>
            <input
              required
              maxLength={40}
              value={name}
              onChange={event => setName(event.target.value)}
              placeholder="Como devemos chamar você?"
            />

            <label>
              {mode === "create" ? "Nome da festa" : "Código da sala"}
            </label>

            {mode === "create" ? (
              <input
                required
                maxLength={80}
                value={roomName}
                onChange={event => setRoomName(event.target.value)}
              />
            ) : (
              <input
                required
                minLength={6}
                maxLength={6}
                value={code}
                onChange={event =>
                  setCode(event.target.value.toUpperCase())
                }
                placeholder="ABC123"
              />
            )}

            <button className="party-gold" disabled={busy}>
              <Users size={18} />
              {busy ? "Conectando..." :
                mode === "create" ? "Criar minha festa" : "Participar"}
            </button>
          </form>
        </section>
      ) : (
        <>
          <section className="party-card party-room-heading">
            <div>
              <span className="party-eyebrow">
                {host ? "ANFITRIÃO" : "CONVIDADO"}
              </span>
              <h1>{room?.name || "KANTOU Party"}</h1>
              <p>{members.length} participantes · Sala {session.code}</p>
            </div>

            <button className="party-outline" onClick={leave}>
              <LogOut size={16} /> Sair
            </button>
          </section>

          {room?.status === "closed" ? (
            <section className="party-card">
              <h2>A festa terminou.</h2>
              <p>Obrigado por cantar com a gente!</p>
              <PartyHistory
                roomId={session.room_id}
                rankingEnabled={room.ranking_enabled}
              />
            </section>
          ) : (
            <div className="party-grid">
              <div className="party-column">
                <section className="party-card">
                  <span className="party-eyebrow">AGORA NO PALCO</span>
                  <h2>{current?.song_title || "O palco espera por você."}</h2>

                  {current && <p>{singer(current.member_id)}</p>}

                  {host && (
                    <>
                      <div className="party-stage" ref={stage}>
                        {room?.stage_device_id ? (
                          <div className="party-stage-empty">
                            <Monitor size={52} />
                            <p>Apresentacao no palco externo.</p>
                            <small>Controle a festa por aqui.</small>
                          </div>
                        ) : showResult ? (
                          <div className="party-stage-empty">
                            <ShowResult
                              key={showResult.queueId}
                              result={showResult}
                              onClose={() => setShowResult(null)}
                            />
                          </div>
                        ) : current ? (
                          <SmartPlayer
                            key={current.id}
                            videoId={current.video_id}
                            title={current.song_title}
                            singer={singer(current.member_id)}
                            delay={room?.countdown_seconds ?? 5}
                            onPlaybackState={playing => {
                              voiceSession.playback(current.id, playing);
                            }}
                            onEnded={() => {
                              setPendingFinish(current.id);
                            }}
                          />
                        ) : (
                          <div className="party-stage-empty">
                            <Mic size={52} />
                            <p>Pronto para começar.</p>
                          </div>
                        )}
                      </div>

                      <div className="party-actions">

                        <button
                          className="party-outline"
                          onClick={() => setTvMode(value => !value)}
                        >
                          <Monitor size={17} />
                          {tvMode ? "Sair do modo TV" : "Modo TV"}
                        </button>
                        <button
                          className="party-gold"
                          disabled={busy || !playback ||
                            (!waiting.length && !current)}
                          onClick={() => next(Boolean(current))}
                        >
                          <Play size={17} />
                          {current ? "Pular / próxima" : "Começar"}
                        </button>

                        {current && (
                          <button
                            className="party-outline"
                            disabled={busy}
                            onClick={() => next(false)}
                          >
                            Concluir apresentação
                          </button>
                        )}

                        <button
                          className="party-outline"
                          onClick={() => {
                            void stage.current?.requestFullscreen()
                              .catch(() => setError("Tela cheia indisponível."));
                          }}
                        >
                          <Monitor size={17} /> Tela cheia
                        </button>
                      </div>
                    </>
                  )}
                </section>

                <section className="party-card">
                  <span className="party-eyebrow">KANTOU MUSIC</span>
                  <h2 id="guest-search">Escolha sua música</h2>

                  <PartyCatalog
                    disabled={searching || busy}
                    onChoose={(title, artist) => {
                      const value = `${artist} ${title}`.slice(0, 180);
                      setQuery(value);
                      void search(value);
                    }}
                  />

                  <p className="kantou-direct-search">
                    Ou procure diretamente uma versao de karaoke:
                  </p>

                  <form
                    className="party-search"
                    onSubmit={event => {
                      event.preventDefault();
                      void search();
                    }}
                  >
                    <input
                      value={query}
                      maxLength={180}
                      onChange={event => setQuery(event.target.value)}
                      placeholder="Música ou artista..."
                    />
                    <button
                      className="party-gold"
                      disabled={searching}
                      aria-label="Buscar músicas"
                    >
                      <Search size={19} />
                    </button>
                  </form>

                  {searching && <p>Buscando versões de karaokê...</p>}

                  {videos.map(video => (
                    <article className="party-track" key={video.id}>
                      <div
                        className="party-thumbnail"
                        style={{
                          backgroundImage: `url("https://i.ytimg.com/vi/${video.id}/mqdefault.jpg")`
                        }}
                      />
                      <div className="party-track-info">
                        <strong>{video.title}</strong>
                        <small>{video.channel} · {video.duration}</small>
                      </div>
                      <button
                        className="party-outline"
                        disabled={busy}
                        onClick={() => add(video)}
                        aria-label={`Adicionar ${video.title}`}
                      >
                        <Plus size={18} /> Fila
                      </button>
                    </article>
                  ))}
                </section>
              </div>

              <aside className="party-column">
                

                {host && (
                  <PhotoBooth
                    singer={showResult?.singer || (current ? singer(current.member_id) : "Estrela da noite")}
                    title={showResult?.title || current?.song_title || "KANTOU Show"}
                  />
                )}
                {host && room && (
                  <StageManager
                    room={room}
                    playing={Boolean(playback?.queue_id)}
                    onRefresh={refresh}
                  />
                )}
                {host && room && (
                  <VoiceLab
                    key={"voice:" + room.id}
                    room={room}
                    onRefresh={refresh}
                  />
                )}
                {room && (
                  <PartyHistory
                    key={"history:" + room.id}
                    roomId={room.id}
                    rankingEnabled={room.ranking_enabled}
                  />
                )}
                {host && room && (
                  <section className="party-card party-settings">
                    <span className="party-eyebrow">CONTROLE DA FESTA</span>
                    <h2>Configuracoes</h2>

                    <label>
                      Avanco automatico
                      <input
                        type="checkbox"
                        checked={room.auto_advance}
                        disabled={busy}
                        onChange={event => updateSettings({
                          auto_advance: event.target.checked
                        })}
                      />
                    </label>

                    <label>
                      Fila inteligente
                      <input
                        type="checkbox"
                        checked={room.fair_queue}
                        disabled={busy}
                        onChange={event => updateSettings({
                          fair_queue: event.target.checked
                        })}
                      />
                    </label>

                    <label>
                      Intervalo
                      <select
                        value={room.countdown_seconds}
                        disabled={busy}
                        onChange={event => updateSettings({
                          countdown_seconds: Number(event.target.value)
                        })}
                      >
                        {[0, 5, 10, 15, 20, 30].map(value => (
                          <option key={value} value={value}>
                            {value} segundos
                          </option>
                        ))}
                      </select>
                    </label>
                  </section>
                )}
                {host && (
                  <section className="party-card party-invite">
                    <span className="party-eyebrow">CONVIDE SUA TURMA</span>
                    <h2>{session.code}</h2>

                    {qr && (
                      <div
                        className="party-qr"
                        role="img"
                        aria-label="QR Code de acesso à sala"
                        style={{ backgroundImage: `url("${qr}")` }}
                      />
                    )}

                    <p>Escaneie para participar pelo celular.</p>

                    <button
                      className="party-outline"
                      disabled={!invite}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(invite);
                          setMessage("Convite copiado!");
                        } catch {
                          setError("Copie o endereço abaixo.");
                        }
                      }}
                    >
                      <Copy size={16} /> Copiar convite
                    </button>

                    <input
                      readOnly
                      value={invite}
                      aria-label="Endereço do convite"
                      onFocus={event => event.target.select()}
                    />
                  </section>
                )}

                <section className="party-card">
                  <span className="party-eyebrow">PRÓXIMAS VOZES</span>
                  <h2>Fila da festa ({waiting.length})</h2>

                  {upcoming && (
                    <div className="party-upcoming">
                      <span>PROXIMA APRESENTACAO</span>
                      <strong>{upcoming.song_title}</strong>
                      <small>{singer(upcoming.member_id)}</small>
                    </div>
                  )}

                  {!waiting.length && (
                    <p>Nenhuma música na fila.</p>
                  )}

                  {waiting.map((song, index) => (
                    <article className="party-track" key={song.id}>
                      <span className="party-number">
                        {String(index + 1).padStart(2, "0")}
                      </span>

                      <Music size={18} />

                      <div className="party-track-info">
                        <strong>{song.song_title}</strong>
                        <small>{singer(song.member_id)}</small>
                      </div>

                      {host && (
                        <div className="party-reorder">
                          <button
                            className="party-icon-button"
                            disabled={busy || index === 0}
                            aria-label="Subir musica"
                            onClick={() => void command(
                              "kantou_move_song",
                              {
                                p_queue_id: song.id,
                                p_direction: -1
                              },
                              "Fila reorganizada."
                            )}
                          >
                            ↑
                          </button>
                          <button
                            className="party-icon-button"
                            disabled={busy || index === waiting.length - 1}
                            aria-label="Descer musica"
                            onClick={() => void command(
                              "kantou_move_song",
                              {
                                p_queue_id: song.id,
                                p_direction: 1
                              },
                              "Fila reorganizada."
                            )}
                          >
                            ↓
                          </button>
                        </div>
                      )}

                      {(host || song.member_id === session.member_id) && (
                        <button
                          className="party-icon-button"
                          disabled={busy}
                          aria-label={`Remover ${song.song_title}`}
                          onClick={() => void command(
                            "kantou_remove_song",
                            { p_queue_id: song.id },
                            "Música removida."
                          )}
                        >
                          <X size={18} />
                        </button>
                      )}
                    </article>
                  ))}
                </section>

                <section className="party-card">
                  <h2>Participantes</h2>

                  {members.map(member => (
                    <div className="party-member" key={member.id}>
                      <Users size={16} />
                      {member.display_name}
                      <small>
                        {member.role === "host" ? "Anfitrião" : "Convidado"}
                      </small>
                      {host && member.role === "guest" && (
                        <button
                          className="party-icon-button"
                          disabled={busy}
                          aria-label={`Remover ${member.display_name}`}
                          onClick={() => {
                            if (window.confirm(
                              `Remover ${member.display_name} da festa?`
                            )) {
                              void command(
                                "kantou_kick_member",
                                { p_member_id: member.id },
                                "Participante removido."
                              );
                            }
                          }}
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                </section>

                {host && (
                  <button
                    className="party-outline"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Encerrar esta festa?")) {
                        void command(
                          "kantou_close_room",
                          {},
                          "Festa encerrada."
                        );
                      }
                    }}
                  >
                    Encerrar sala
                  </button>
                )}
              </aside>
            </div>
          )}
        </>
      )}

      {(error || message) && (
        <div className="party-feedback" role="status">
          <span>{error || message}</span>
          <button onClick={() => {
            setError("");
            setMessage("");
          }} aria-label="Fechar mensagem">
            <X size={18} />
          </button>
        </div>
      )}

      <footer className="party-footer">
        Desenvolvido por Cassiano Calian
      </footer>
    </main>
  );
}

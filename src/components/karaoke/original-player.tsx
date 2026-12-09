"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import {
  Play,
  Pause,
  RotateCcw,
  Maximize,
  Mic,
  Volume2,
  ArrowLeft
} from "lucide-react";

import {
  parseLrc,
  activeLyric,
  formatTime
} from "@/lib/karaoke/lrc";

import type {
  OriginalTrack
} from "@/lib/karaoke/storage";

export default function OriginalPlayer({
  track,
  onClose,
  onEnded
}: {
  track: OriginalTrack;
  onClose: () => void;
  onEnded: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  const [url, setUrl] = useState("");
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [speed, setSpeed] = useState(1);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState("");

  const lines = useMemo(
    () => parseLrc(track.lyrics),
    [track.lyrics]
  );

  const index = activeLyric(lines, time + offset);

  useEffect(() => {
    const source = URL.createObjectURL(track.audio);
    const timer = setTimeout(() => setUrl(source), 0);

    return () => {
      clearTimeout(timer);
      URL.revokeObjectURL(source);
    };
  }, [track.audio]);

  useEffect(() => {
    if (!playing) return;

    let frame = 0;

    function update() {
      if (audio.current) {
        setTime(audio.current.currentTime);
      }

      frame = requestAnimationFrame(update);
    }

    frame = requestAnimationFrame(update);

    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    if (audio.current) {
      audio.current.volume = volume;
      audio.current.playbackRate = speed;
      audio.current.preservesPitch = true;
    }
  }, [volume, speed, url]);

  async function toggle() {
    const player = audio.current;

    if (!player) return;

    if (!player.paused) {
      player.pause();
      return;
    }

    if (player.ended) {
      player.currentTime = 0;
    }

    try {
      setFinished(false);
      setError("");
      await player.play();
    } catch {
      setError("Nao foi possivel reproduzir este audio.");
    }
  }

  function restart() {
    if (!audio.current) return;

    audio.current.currentTime = 0;
    setTime(0);
    setFinished(false);
  }

  return (
    <div className="ko-stage" ref={stage}>
      <audio
        ref={audio}
        src={url || undefined}
        preload="metadata"
        onLoadedMetadata={event => {
          setDuration(event.currentTarget.duration);
        }}
        onTimeUpdate={event => {
          setTime(event.currentTarget.currentTime);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setFinished(true);
          onEnded();
        }}
        onError={() => {
          if (url) {
            setError("Formato de audio indisponivel.");
          }
        }}
      />

      <header className="ko-stage-header">
        <button onClick={onClose}>
          <ArrowLeft size={18} /> Biblioteca
        </button>

        <span>KANTOU ORIGINAL</span>

        <button onClick={() => {
          if (document.fullscreenElement) {
            void document.exitFullscreen();
          } else {
            void stage.current?.requestFullscreen()
              .catch(() => setError("Use F11 para tela cheia."));
          }
        }}>
          <Maximize size={18} /> Tela cheia
        </button>
      </header>

      <div className="ko-song-heading">
        <h2>{track.title}</h2>
        <p>{track.artist}</p>
      </div>

      <div
        className={`ko-ambient ${playing ? "is-playing" : ""}`}
        aria-hidden="true"
      >
        {Array.from({ length: 36 }, (_, i) => (
          <i
            key={i}
            style={{
              height: `${12 + Math.abs(Math.sin(i * 1.7)) * 38}px`,
              animationDelay: `${i * 0.065}s`
            }}
          />
        ))}
      </div>

      <section className="ko-lyrics">
        {finished ? (
          <>
            <Mic size={60} />
            <h1>O palco foi seu.</h1>
            <p>Apresentacao concluida.</p>
          </>
        ) : lines.length ? (
          <>
            <p className="ko-previous">
              {lines[index - 1]?.text || ""}
            </p>

            <h1 key={index}>
              {index >= 0
                ? lines[index]?.text || "..."
                : "Prepare-se para cantar"}
            </h1>

            <p className="ko-next">
              {lines[index + 1]?.text || ""}
            </p>
          </>
        ) : (
          <>
            <Mic size={56} />
            <h1>{track.title}</h1>
            <p>Instrumental sem letra sincronizada.</p>
          </>
        )}
      </section>

      <div className="ko-controls">
        <input
          type="range"
          aria-label="Posicao da musica"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(time, duration || 1)}
          onChange={event => {
            const position = Number(event.target.value);

            if (audio.current) {
              audio.current.currentTime = position;
            }

            setTime(position);
          }}
        />

        <div className="ko-times">
          <span>{formatTime(time)}</span>
          <span>{formatTime(duration)}</span>
        </div>

        <div className="ko-control-row">
          <button onClick={restart} aria-label="Reiniciar">
            <RotateCcw size={20} />
          </button>

          <button
            className="ko-play"
            onClick={() => void toggle()}
            aria-label={playing ? "Pausar" : "Reproduzir"}
          >
            {playing ? <Pause size={26} /> : <Play size={26} />}
          </button>

          <label className="ko-volume">
            <Volume2 size={18} />

            <input
              aria-label="Volume"
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={event => {
                setVolume(Number(event.target.value));
              }}
            />
          </label>

          <label>
            Velocidade

            <select
              value={speed}
              onChange={event => {
                setSpeed(Number(event.target.value));
              }}
            >
              {[0.75, 0.9, 1, 1.1, 1.25].map(value => (
                <option key={value} value={value}>
                  {value}x
                </option>
              ))}
            </select>
          </label>

          <label>
            Ajuste da letra

            <input
              type="number"
              min={-30}
              max={30}
              step={0.1}
              value={offset}
              onChange={event => {
                setOffset(Number(event.target.value));
              }}
            />
          </label>
        </div>

        {error && <p role="alert">{error}</p>}
      </div>

      <footer>Desenvolvido por Cassiano Calian</footer>
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { getShowPhrase } from "./show-phrases";
import { Trophy, X, Volume2, VolumeX, RotateCcw } from "lucide-react";
import {
  drumRoll,
  revealSound,
  unlockShowAudio
} from "./show-sounds";

export type ShowResultData = {
  queueId: string;
  title: string;
  singer: string;
  score: number | null;
  saved: boolean;
  method?: string | null;
};

export default function ShowResult({
  result,
  onClose
}: {
  result: ShowResultData;
  onClose: () => void;
}) {
  const [value, setValue] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [sound, setSound] = useState(true);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (result.score === null) return;

    const target = Math.max(0, Math.min(100, result.score));
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const duration = reduced ? 300 : 2900;
    const start = performance.now();

    let frame = 0;
    const stopRoll = sound && !reduced
      ? drumRoll()
      : () => {};

    function animate(now: number) {
      const progress = Math.min((now - start) / duration, 1);

      setValue(Math.round(
        target * (1 - Math.pow(1 - progress, 2))
      ));

      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      } else {
        stopRoll();
        setPhrase(getShowPhrase(target, result.queueId));
        setRevealed(true);

        if (sound) revealSound();
      }
    }

    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      stopRoll();
    };
  }, [result.score, result.queueId, cycle, sound]);

  async function replay() {
    await unlockShowAudio();
    setValue(0);
    setRevealed(false);
    setCycle(previous => previous + 1);
  }

  return (
    <section
      className={`show-result show-finale ${revealed ? "is-revealed" : ""}`}
      aria-label="Resultado da apresentação"
    >
      <div className="finale-light finale-light-one" aria-hidden="true" />
      <div className="finale-light finale-light-two" aria-hidden="true" />
      <div className="finale-fog" aria-hidden="true" />

      <button className="show-close" onClick={onClose}
        aria-label="Fechar resultado">
        <X size={24} />
      </button>

      <button
        className="finale-sound"
        aria-label={sound ? "Desativar som" : "Ativar som"}
        onClick={() => {
          void unlockShowAudio();
          setSound(previous => !previous);
          setValue(0);
          setRevealed(false);
        }}
      >
        {sound ? <Volume2 size={21} /> : <VolumeX size={21} />}
      </button>

      <Image
        src="/kantou-transparent.webp"
        width={180}
        height={180}
        alt="KANTOU"
        className="show-logo"
        unoptimized
      />

      <span className="party-eyebrow">JURADO KANTOU</span>

      <h2>
        {result.score === null || revealed
          ? "Você brilhou!"
          : "Preparando seu resultado..."}
      </h2>

      <h3>{result.singer}</h3>
      <p>{result.title}</p>

      {result.score !== null ? (
        <>
          <div className="finale-score-wrap">
            <div className="finale-orbit" aria-hidden="true" />

            <div className="show-score-ring finale-score">
              <strong>{value}</strong>
              <small>DE 100</small>
            </div>
          </div>

          {revealed ? (
            <div className="finale-celebration" aria-hidden="true">
              <Trophy size={36} />
              <div className="finale-stars">
                {Array.from({length: 16}, (_, i) => (
                  <span key={i} style={{
                    left: `${(i * 37) % 100}%`,
                    top: `${(i * 23) % 100}%`,
                    animationDelay: `${i * .045}s`
                  }}>✦</span>
                ))}
              </div>
            </div>
          ) : (
            <p className="finale-suspense">Calculando sua pontuação...</p>
          )}

          {revealed && phrase && (
            <div className="finale-funny-phrase" role="status">
              {phrase}
            </div>
          )}

          <h3>Nota da festa</h3>

          <div className="show-score-track">
            <div style={{width: `${value}%`}} />
          </div>

          <small>
            {result.method === "party_fun_v1"
              ? "Nota sorteada para diversão. Sem análise vocal."
              : "Avaliação de estabilidade vocal, não de afinação musical."}
          </small>

          {revealed && (
            <p role="status">
              {result.saved
                ? "Resultado registrado no histórico."
                : "Resultado local, não confirmado no histórico."}
            </p>
          )}

          {revealed && (
            <button className="party-outline"
              onClick={() => void replay()}>
              <RotateCcw size={17} /> Repetir revelação
            </button>
          )}
        </>
      ) : (
        <p>
          Apresentação concluída!
          Sem amostras vocais suficientes para avaliação.
        </p>
      )}

      <button className="party-gold" onClick={onClose}>
        Continuar
      </button>
    </section>
  );
}

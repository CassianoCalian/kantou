"use client";

import { Mic, Music2 } from "lucide-react";

export default function StageInterlude({
  title,
  singer
}: {
  title: string;
  singer: string;
}) {
  return (
    <div
      className="kantou-interlude"
      role="status"
      aria-live="polite"
    >
      <div className="kantou-interlude-orbit">
        <Mic size={48} />
      </div>

      <span>APRESENTACAO CONCLUIDA</span>

      <h1>O palco foi seu.</h1>

      <div className="kantou-interlude-song">
        <Music2 size={20} />
        <strong>{title}</strong>
      </div>

      <p>{singer}</p>

      <small>Aguardando a proxima apresentacao.</small>
    </div>
  );
}
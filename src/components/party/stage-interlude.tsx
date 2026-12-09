"use client";

import Image from "next/image";
import { Music2, Sparkles } from "lucide-react";

export default function StageInterlude({
  title,
  singer
}: {
  title: string;
  singer: string;
}) {
  return (
    <div className="kantou-interlude show-interlude" role="status">
      <Image
        src="/kantou-transparent.webp"
        width={180}
        height={180}
        alt="KANTOU"
        className="show-logo"
        unoptimized
      />

      <Sparkles size={30} />
      <span>APRESENTAÇÃO CONCLUÍDA</span>
      <h1>Você brilhou!</h1>

      <div className="kantou-interlude-song">
        <Music2 size={20} />
        <strong>{title}</strong>
      </div>

      <p>{singer}</p>
      <small>Aguardando a próxima apresentação.</small>
    </div>
  );
}
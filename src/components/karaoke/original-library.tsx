"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  ArrowLeft,
  Music,
  Upload,
  Play,
  Trash2
} from "lucide-react";

import OriginalPlayer from "./original-player";

import {
  listTracks,
  saveTrack,
  removeTrack,
  type OriginalTrack
} from "@/lib/karaoke/storage";

import { parseLrc } from "@/lib/karaoke/lrc";

export default function OriginalLibrary() {
  const [tracks, setTracks] = useState<OriginalTrack[]>([]);
  const [current, setCurrent] = useState<OriginalTrack | null>(null);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [audio, setAudio] = useState<File | null>(null);
  const [lyrics, setLyrics] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let disposed = false;

    void listTracks()
      .then(items => {
        if (!disposed) setTracks(items);
      })
      .catch(() => {
        if (!disposed) {
          setMessage("Biblioteca local indisponivel.");
        }
      });

    return () => {
      disposed = true;
    };
  }, []);

  async function add() {
    if (!audio || !title.trim() || !authorized || busy) {
      return;
    }

    if (audio.size > 100 * 1024 * 1024) {
      setMessage("O audio deve ter ate 100 MB.");
      return;
    }

    if (lyrics.trim() && !parseLrc(lyrics).length) {
      setMessage("O arquivo LRC nao possui tempos validos.");
      return;
    }

    setBusy(true);

    try {
      const track: OriginalTrack = {
        id: crypto.randomUUID(),
        title: title.trim(),
        artist: artist.trim() || "Artista nao informado",
        audio,
        lyrics,
        createdAt: Date.now()
      };

      await saveTrack(track);

      setTracks(await listTracks());
      setTitle("");
      setArtist("");
      setAudio(null);
      setLyrics("");
      setAuthorized(false);

      setMessage("Musica adicionada com sucesso.");
    } catch {
      setMessage(
        "Falha ao salvar. Verifique o espaco do navegador."
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm("Remover esta musica da biblioteca?")) {
      return;
    }

    try {
      await removeTrack(id);
      setTracks(await listTracks());
    } catch {
      setMessage("Nao foi possivel remover a musica.");
    }
  }

  if (current) {
    return (
      <OriginalPlayer
        key={current.id}
        track={current}
        onClose={() => setCurrent(null)}
        onEnded={() => setMessage("Apresentacao concluida.")}
      />
    );
  }

  const filtered = tracks.filter(track =>
    `${track.title} ${track.artist}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  return (
    <main className="ko-library">
      <header className="ko-library-header">
        <Link href="/">
          <ArrowLeft size={18} /> Inicio
        </Link>

        <span>KANTOU ORIGINAL</span>

        <Link href="/party">KANTOU Party</Link>
      </header>

      <section className="ko-hero">
        <span>YOUR VOICE. YOUR STAGE.</span>
        <h1>A musica e sua.</h1>
        <p>
          Seu proprio acervo de instrumentais e letras
          sincronizadas.
        </p>

        <strong>{tracks.length} musicas importadas</strong>
      </section>

      <div className="ko-library-grid">
        <section className="ko-panel">
          <h2><Upload size={22} /> Importar musica</h2>

          <form onSubmit={event => {
            event.preventDefault();
            void add();
          }}>
            <label>
              Nome da musica
              <input
                required
                maxLength={250}
                value={title}
                onChange={event => setTitle(event.target.value)}
              />
            </label>

            <label>
              Artista
              <input
                maxLength={150}
                value={artist}
                onChange={event => setArtist(event.target.value)}
              />
            </label>

            <label>
              Instrumental MP3, WAV, OGG ou M4A
              <input
                key={audio ? "selected" : "empty"}
                type="file"
                accept=".mp3,.wav,.ogg,.m4a,audio/*"
                onChange={event => {
                  setAudio(event.target.files?.[0] ?? null);
                }}
              />

              {audio && <small>{audio.name}</small>}
            </label>

            <label>
              Letra sincronizada LRC (opcional)
              <input
                type="file"
                accept=".lrc,.txt,text/plain"
                onChange={async event => {
                  const file = event.target.files?.[0];

                  if (!file) return;

                  if (file.size > 1024 * 1024) {
                    setMessage("Letra muito grande.");
                    return;
                  }

                  try {
                    setLyrics(await file.text());
                  } catch {
                    setMessage("Falha ao ler a letra.");
                  }
                }}
              />
            </label>

            <textarea
              rows={5}
              aria-label="Letra no formato LRC"
              placeholder={"[00:05.00] Primeiro verso\n[00:10.00] Segundo verso"}
              value={lyrics}
              onChange={event => setLyrics(event.target.value)}
            />

            <label className="ko-check">
              <input
                type="checkbox"
                checked={authorized}
                onChange={event => {
                  setAuthorized(event.target.checked);
                }}
              />

              Possuo autorizacao para utilizar estes arquivos.
            </label>

            <button
              className="ko-gold"
              disabled={!audio || !authorized || busy}
            >
              {busy ? "Importando..." : "Adicionar ao acervo"}
            </button>
          </form>
        </section>

        <section className="ko-panel">
          <h2><Music size={22} /> Minha biblioteca</h2>

          <input
            aria-label="Buscar na biblioteca"
            placeholder="Buscar musica ou artista..."
            value={query}
            onChange={event => setQuery(event.target.value)}
          />

          {!filtered.length && (
            <p>Nenhuma musica encontrada no acervo local.</p>
          )}

          {filtered.map(track => (
            <article className="ko-track" key={track.id}>
              <Music size={22} />

              <div>
                <strong>{track.title}</strong>
                <small>{track.artist}</small>
                <small>
                  {parseLrc(track.lyrics).length
                    ? "Letra sincronizada"
                    : "Instrumental"}
                </small>
              </div>

              <button
                aria-label={`Cantar ${track.title}`}
                onClick={() => setCurrent(track)}
              >
                <Play size={20} />
              </button>

              <button
                aria-label={`Remover ${track.title}`}
                onClick={() => void remove(track.id)}
              >
                <Trash2 size={18} />
              </button>
            </article>
          ))}
        </section>
      </div>

      {message && <p role="status">{message}</p>}

      <footer>Desenvolvido por Cassiano Calian</footer>
    </main>
  );
}
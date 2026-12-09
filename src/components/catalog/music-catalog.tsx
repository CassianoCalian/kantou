"use client";
import VideoPicker from "./video-picker";

import { useEffect, useRef, useState } from "react";
import {
  Search,
  Music2,
  Disc3,
  ArrowUpRight,
  LoaderCircle,
  ChevronDown,
  Mic2,
  Globe2,
  Clock3
} from "lucide-react";

import type {
  CatalogSong,
  CatalogResponse
} from "@/types/catalog";

type Mode = "all" | "artist" | "title";

const collections = [
  {
    title: "Brasil em destaque",
    subtitle: "Grandes vozes nacionais",
    image: "pagode",
    icon: Mic2,
    artists: [
      "Sorriso Maroto",
      "Marília Mendonça",
      "Thiaguinho",
      "Anitta",
      "Jorge & Mateus",
      "Belo"
    ]
  },
  {
    title: "Global Hits",
    subtitle: "Sucessos internacionais",
    image: "international",
    icon: Globe2,
    artists: [
      "Bruno Mars",
      "Lady Gaga",
      "Taylor Swift",
      "Adele",
      "Beyoncé",
      "Shakira"
    ]
  },
  {
    title: "Clássicos eternos",
    subtitle: "Uma viagem no tempo",
    image: "rock",
    icon: Clock3,
    artists: [
      "Queen",
      "ABBA",
      "Michael Jackson",
      "Legião Urbana",
      "Tim Maia",
      "Rita Lee"
    ]
  }
];

function songKey(song: CatalogSong) {
  return `${song.artist}:${song.title}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s*[\[(](ao vivo|live|remaster(?:ed)?)[^\])]*[\])]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function duration(seconds: number | null) {
  if (!seconds) return "--:--";

  return `${Math.floor(seconds / 60)}:${String(
    seconds % 60
  ).padStart(2, "0")}`;
}

export default function MusicCatalog() {
  const [selectedVideoQuery, setSelectedVideoQuery] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Mode>("all");
  const [songs, setSongs] = useState<CatalogSong[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [activeQuery, setActiveQuery] = useState("");
  const [activeMode, setActiveMode] = useState<Mode>("all");

  const controller = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  async function search(
    value: string,
    searchMode: Mode,
    nextOffset = 0
  ) {
    const clean = value.trim();

    if (clean.length < 2) {
      setError("Digite uma música ou artista.");
      return;
    }

    controller.current?.abort();

    const request = new AbortController();
    controller.current = request;

    setLoading(true);
    setError("");
    setSearched(true);

    if (nextOffset === 0) {
      setSongs([]);
      setOffset(0);
      setHasMore(false);
      setActiveQuery(clean);
      setActiveMode(searchMode);
    }

    try {
      const params = new URLSearchParams({
        q: clean,
        mode: searchMode,
        offset: String(nextOffset),
        limit: "30"
      });

      const response = await fetch(
        `/api/catalog/search?${params}`,
        { signal: request.signal }
      );

      if (!response.ok) {
        throw new Error("A fonte musical está temporariamente indisponível. Tente novamente.");
      }

      const data: CatalogResponse = await response.json();

      if (request.signal.aborted) return;

      setSongs(previous => {
        const combined = nextOffset
          ? [...previous, ...data.songs]
          : data.songs;

        const seen = new Set<string>();

        return combined.filter(song => {
          const key = songKey(song);

          if (seen.has(key)) return false;

          seen.add(key);
          return true;
        });
      });

      setOffset(data.offset + data.limit);
      setHasMore(data.hasMore && data.offset + data.limit <= 1000);

      if (nextOffset === 0) {
        requestAnimationFrame(() => {
          resultsRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "nearest"
          });
        });
      }
    } catch (err) {
      if (request.signal.aborted) return;

      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível consultar o catálogo."
      );
    } finally {
      if (controller.current === request) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    function handleCatalogSearch(event: Event) {
      const value = (event as CustomEvent<string>).detail;

      if (typeof value !== "string" || value.trim().length < 2) {
        return;
      }

      setQuery(value);
      setMode("all");

      const form = document.querySelector<HTMLFormElement>(
        ".catalog-search"
      );

      requestAnimationFrame(() => {
        form?.requestSubmit();
      });
    }

    window.addEventListener("kantou:search", handleCatalogSearch);

    return () => {
      window.removeEventListener("kantou:search", handleCatalogSearch);
    };
  }, []);

  function selectArtist(artist: string) {
    setQuery(artist);
    setMode("artist");
    void search(artist, "artist");
  }

  return (
    <section className="panel catalog-premium">
        {selectedVideoQuery && (
          <VideoPicker
            key={selectedVideoQuery}
            query={selectedVideoQuery}
            onClose={() => setSelectedVideoQuery(null)}
          />
        )}
      <div className="section-title">
        <div>
          <span className="eyebrow">KANTOU MUSIC</span>
          <h2>Biblioteca musical</h2>
        </div>
        <Disc3 size={26} />
      </div>

      <p className="catalog-description">
        Grandes sucessos, novas descobertas e músicas
        que marcaram gerações.
      </p>

      <form
        className="catalog-search"
        onSubmit={event => {
          event.preventDefault();
          void search(query, mode);
        }}
      >
        <Search size={21} />

        <input
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Encontre sua próxima música..."
          aria-label="Pesquisar no catálogo"
          maxLength={100}
        />

        <button
          type="submit"
          className="gold-button"
          disabled={loading}
        >
          {loading ? (
            <LoaderCircle className="catalog-spinner" size={18} />
          ) : (
            <Search size={18} />
          )}
          Buscar
        </button>
      </form>

      <div className="catalog-filters">
        {([
          ["all", "Todos"],
          ["artist", "Artistas"],
          ["title", "Músicas"]
        ] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            className={mode === value ? "selected" : ""}
            onClick={() => setMode(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div ref={resultsRef} aria-busy={loading}>
        {searched && (
          <div className="catalog-results">
            <div className="catalog-result-heading">
              <h3>{activeQuery}</h3>
              <span>{songs.length} músicas encontradas</span>
            </div>

            {error && (
              <div className="catalog-feedback" role="alert">
                <p>{error}</p>
                <button
                  className="outline-button"
                  onClick={() =>
                    void search(activeQuery, activeMode)
                  }
                >
                  Tentar novamente
                </button>
              </div>
            )}

            {loading && songs.length === 0 && (
              <div className="catalog-feedback" role="status">
                <LoaderCircle
                  size={30}
                  className="catalog-spinner"
                />
                <p>Consultando a biblioteca musical...</p>
              </div>
            )}

            {!loading && !error && songs.length === 0 && (
              <div className="catalog-feedback">
                <Music2 size={30} />
                <p>Nenhuma música encontrada nesta página.</p>
              </div>
            )}

            {songs.map(song => (
              <article
                className="catalog-track"
                key={song.id}
              >
                <div className="catalog-track-art">
                  <Music2 size={23} strokeWidth={1.4} />
                </div>

                <div className="catalog-track-info">
                  <strong>{song.title}</strong>
                  <span>{song.artist}</span>
                  <small>
                    {song.releaseDate?.slice(0, 4) || "Ano não informado"}
                    {" · "}
                    {duration(song.duration)}
                  </small>
                </div>

                <button
                  type="button"
                  className="catalog-track-action"
                  onClick={() =>
                    setSelectedVideoQuery(
                      `${song.artist} ${song.title}`
                    )
                  }
                  aria-label={`Escolher karaokê de ${song.title}`}
                >
                  <Mic2 size={17} />
                  <span>Cantar</span>
                  <ArrowUpRight size={14} />
                </button>
              </article>
            ))}

            {hasMore && (
              <button
                className="outline-button catalog-more"
                disabled={loading}
                onClick={() =>
                  void search(activeQuery, activeMode, offset)
                }
              >
                {loading ? "Carregando..." : "Carregar mais músicas"}
                <ChevronDown size={17} />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="catalog-collection-heading">
        <span className="eyebrow">CURADORIA MUSICAL</span>
        <h3>Descubra novas coleções</h3>
      </div>

      <div className="catalog-collections">
        {collections.map(collection => (
          <article
            className="catalog-collection"
            key={collection.title}
          >
            <div
              className="catalog-collection-cover"
              style={{
                backgroundImage:
                  `linear-gradient(0deg, #0c0b0ef5, #0c0b0e15), url("/images/${collection.image}.webp")`
              }}
            >
              <collection.icon size={23} />
              <div>
                <h3>{collection.title}</h3>
                <small>{collection.subtitle}</small>
              </div>
            </div>

            <div className="catalog-artists">
              {collection.artists.map(artist => (
                <button
                  key={artist}
                  onClick={() => selectArtist(artist)}
                >
                  {artist}
                  <ArrowUpRight size={13} />
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>

      <div className="catalog-footer">
        <Disc3 size={16} />
        Biblioteca em expansão
        <span>Dados musicais: MusicBrainz</span>
      </div>
    </section>
  );
}
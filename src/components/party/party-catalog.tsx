"use client";

import { useEffect, useRef, useState } from "react";
import { Music, Search, ChevronLeft, ChevronRight } from "lucide-react";

type Song = {
  id: string;
  title: string;
  artist: string;
};

export default function PartyCatalog({
  onChoose,
  disabled
}: {
  onChoose: (title: string, artist: string) => void;
  disabled: boolean;
}) {
  const [query, setQuery] = useState("");
  const [songs, setSongs] = useState<Song[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(false);
  const [open, setOpen] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => request.current?.abort();
  }, []);

  async function search(nextPage = 1, remote = online) {
    request.current?.abort();

    const controller = new AbortController();
    request.current = controller;

    setLoading(true);
    setError("");
    setSongs([]);
    setHasMore(false);
    setPage(nextPage);
    setOnline(remote);

    try {
      if (remote && query.trim().length < 2) {
        throw new Error("Digite o nome da musica ou artista.");
      }

      const params = new URLSearchParams({
        q: query.trim().slice(0, 100),
        limit: "20"
      });

      if (remote) {
        params.set("offset", String((nextPage - 1) * 20));
      } else {
        params.set("page", String(nextPage));
      }

      const response = await fetch(
        `${remote ? "/api/catalog/search" : "/api/library"}?${params}`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        throw new Error("Catalogo temporariamente indisponivel.");
      }

      const data = await response.json();

      if (controller.signal.aborted) return;

      setSongs(data.songs ?? []);
      setTotal(data.total ?? 0);
      setHasMore(Boolean(data.hasMore));
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : "Falha na busca.");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <div className="kantou-party-catalog">
      <button
        type="button"
        className="party-outline"
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
      >
        <Music size={18} />
        {open ? "Fechar catalogo" : "Explorar catalogo musical"}
      </button>

      {open && (
        <>
          <div className="party-tabs">
            <button
              className={!online ? "selected" : ""}
              disabled={loading}
              onClick={() => void search(1, false)}
            >
              Acervo KANTOU
            </button>

            <button
              className={online ? "selected" : ""}
              disabled={loading}
              onClick={() => void search(1, true)}
            >
              Catalogo online
            </button>
          </div>

          <form
            className="party-search"
            onSubmit={event => {
              event.preventDefault();
              void search(1);
            }}
          >
            <input
              value={query}
              maxLength={100}
              onChange={event => setQuery(event.target.value)}
              placeholder="Musica ou artista"
              aria-label="Pesquisar catalogo"
            />

            <button
              className="party-gold"
              disabled={loading}
              aria-label="Pesquisar"
            >
              <Search size={18} />
            </button>
          </form>

          {loading && <p>Buscando musicas...</p>}
          {error && <p role="alert">{error}</p>}

          {!loading && songs.length > 0 && (
            <small>
              {total.toLocaleString("pt-BR")} registros encontrados
            </small>
          )}

          {songs.map(song => (
            <article
              className="party-track"
              key={song.id}
            >
              <Music size={20} />

              <div className="party-track-info">
                <strong>{song.title}</strong>
                <small>{song.artist}</small>
              </div>

              <button
                className="party-outline"
                disabled={disabled}
                onClick={() => onChoose(song.title, song.artist)}
              >
                Cantar
              </button>
            </article>
          ))}

          {(page > 1 || hasMore) && (
            <div className="kantou-catalog-pagination">
              <button
                className="party-outline"
                disabled={loading || page === 1}
                onClick={() => void search(page - 1)}
                aria-label="Pagina anterior"
              >
                <ChevronLeft size={18} />
              </button>

              <span>Pagina {page}</span>

              <button
                className="party-outline"
                disabled={loading || !hasMore}
                onClick={() => void search(page + 1)}
                aria-label="Proxima pagina"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}

          <small>
            Selecione uma musica para localizar
            versoes de karaoke disponiveis.
          </small>
        </>
      )}
    </div>
  );
}
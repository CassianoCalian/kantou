"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

import {
  ArrowLeft,
  Search,
  Music,
  Mic,
  Play,
  Users,
  Maximize
} from "lucide-react";

import SmartPlayer from "@/components/party/smart-player";
import type { KaraokeVideo } from "@/types/video";

type Song = {
  id: string;
  title: string;
  artist: string;
  genre?: string;
};

export default function MusicHub() {
  const [query, setQuery] = useState("");
  const [songs, setSongs] = useState<Song[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [selected, setSelected] = useState<Song | null>(null);
  const [videos, setVideos] = useState<KaraokeVideo[]>([]);
  const [current, setCurrent] = useState<KaraokeVideo | null>(null);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [lyricsStatus, setLyricsStatus] = useState("");
  const [message, setMessage] = useState("");
  const [online, setOnline] = useState(false);
  const [catalogStatus, setCatalogStatus] = useState("");
  const [forceOnline, setForceOnline] = useState(false);
  const [direct, setDirect] = useState(false);

  const stage = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setLoading(true);
      setCatalogStatus("");
      setSongs([]);
      setHasMore(false);

      const clean = query.trim().slice(0, 100);

      try {
        const params = new URLSearchParams({
          q: clean,
          page: String(page),
          limit: "30"
        });

        const response = await fetch(
          `/api/library?${params}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("Catalogo local indisponivel.");
        }

        const local = await response.json();

        if (controller.signal.aborted) return;

        setTotal(local.libraryTotal || 0);

        const useOnline =
          clean.length >= 2 &&
          (forceOnline || local.total === 0);

        setOnline(useOnline);

        if (!useOnline) {
          setSongs(local.songs || []);
          setHasMore(Boolean(local.hasMore));

          setCatalogStatus(
            `${local.total || 0} resultados no acervo KANTOU.`
          );

          return;
        }

        setCatalogStatus("Consultando catalogo online...");

        const remoteParams = new URLSearchParams({
          q: clean,
          offset: String((page - 1) * 30),
          limit: "30",
          mode: "all"
        });

        const remote = await fetch(
          `/api/catalog/search?${remoteParams}`,
          { signal: controller.signal }
        );

        if (!remote.ok) {
          throw new Error(
            "Catalogo online indisponivel. Use a busca direta."
          );
        }

        const data = await remote.json();

        if (controller.signal.aborted) return;

        setSongs(data.songs || []);
        setHasMore(
          Boolean(data.hasMore) && page < 34
        );

        setCatalogStatus(
          data.songs?.length
            ? "Resultados do catalogo online."
            : "Nenhum resultado. Tente buscar karaoke diretamente."
        );
      } catch (error) {
        if (!controller.signal.aborted) {
          setCatalogStatus(
            error instanceof Error
              ? error.message
              : "Pesquisa indisponivel."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 850);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, page, forceOnline]);

  useEffect(() => {
    return () => request.current?.abort();
  }, []);

  async function choose(song: Song, directSearch = false) {
    setDirect(directSearch);
    request.current?.abort();

    const controller = new AbortController();
    request.current = controller;

    setSelected(song);
    setVideos([]);
    setSearching(true);
    setMessage("");
    setLyricsStatus(
      directSearch
        ? ""
        : "Consultando letras..."
    );

    const lyricsParams = new URLSearchParams({
      title: song.title,
      artist: song.artist
    });

    if (!directSearch) void fetch(`/api/lyrics?${lyricsParams}`, {
      signal: controller.signal
    })
      .then(async response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(data => {
        if (controller.signal.aborted) return;

        setLyricsStatus(
          data.lyrics?.syncedLyrics
            ? "Letra sincronizada localizada. Requer audio compativel."
            : "Letra sincronizada nao localizada."
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLyricsStatus("Consulta de letras indisponivel.");
        }
      });

    try {
      const params = new URLSearchParams({
        q: `${song.artist} ${song.title}`.trim().slice(0, 180)
      });

      const response = await fetch(
        `/api/videos/search?${params}`,
        { signal: controller.signal }
      );

      if (!response.ok) {
        throw new Error("Pesquisa de videos indisponivel.");
      }

      const data = await response.json();

      if (controller.signal.aborted) return;

      setVideos(data.videos || []);

      if (!data.videos?.length) {
        setMessage("Nenhuma versao encontrada.");
      }
    } catch {
      if (!controller.signal.aborted) {
        setMessage("Nao foi possivel localizar os videos.");
      }
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }

  return (
    <main className="ko-library kh-hub">
      <header className="ko-library-header">
        <Link href="/">
          <ArrowLeft size={18} /> Inicio
        </Link>

        <span>KANTOU MUSIC</span>

        <Link href="/party">
          <Users size={18} /> Party
        </Link>
      </header>

      <section className="ko-hero">
        <span>O SEU PROXIMO SHOW</span>
        <h1>Escolha. Cante. Brilhe.</h1>
        <p>Encontre sua musica sem baixar arquivos.</p>
        <strong>
          {total.toLocaleString("pt-BR")} musicas no catalogo
        </strong>
      </section>

      {current && (
        <section className="ko-panel">
          <div className="kh-player-header">
            <h2>{current.title}</h2>

            <button onClick={() => {
              void stage.current?.requestFullscreen()
                .catch(() => setMessage("Tela cheia indisponivel."));
            }}>
              <Maximize size={18} /> Tela cheia
            </button>

            <button onClick={() => setCurrent(null)}>
              Fechar
            </button>
          </div>

          <div className="kh-stage" ref={stage}>
            <SmartPlayer
              key={current.id}
              videoId={current.id}
              title={current.title}
              singer="KANTOU"
              delay={0}
              onEnded={() => setMessage("Apresentacao concluida.")}
            />
          </div>

          <small>Reproducao pelo player oficial do YouTube.</small>
        </section>
      )}

      <div className="ko-library-grid kh-grid">
        <section className="ko-panel">
          <h2><Search size={22} /> Catalogo musical</h2>

          <input
            aria-label="Pesquisar musica ou artista"
            placeholder="Qual musica vamos cantar?"
            value={query}
            onChange={event => {
              request.current?.abort();
              setSelected(null);
              setVideos([]);
              setSearching(false);
              setLyricsStatus("");
              setMessage("");
              setDirect(false);
              setOnline(false);
              setSongs([]);
              setHasMore(false);
              setLoading(true);
              setCatalogStatus("");
              setForceOnline(false);
              setQuery(event.target.value);
              setPage(1);
            }}
          />

          <div className="kh-search-actions">
            <button
              type="button"
              className="ko-gold"
              disabled={query.trim().length < 2 || searching}
              onClick={() => void choose({
                id: "direct-search",
                title: query.trim(),
                artist: ""
              }, true)}
            >
              <Play size={17} />
              Buscar karaoke diretamente
            </button>

            <button
              type="button"
              disabled={query.trim().length < 2 || loading}
              onClick={() => {
                setPage(1);
                setForceOnline(value => !value);
              }}
            >
              {forceOnline
                ? "Priorizar acervo local"
                : "Pesquisar no catalogo online"}
            </button>
          </div>

          {loading && <p>Buscando musicas...</p>}

          {catalogStatus && (
            <p role="status">{catalogStatus}</p>
          )}

          {!loading && songs.length > 0 && (
            <small className="kh-search-source">
              {online ? "CATALOGO ONLINE" : "ACERVO KANTOU"}
            </small>
          )}

          {!loading && !songs.length && (
            <p>
              Tente outro nome ou use a busca direta de karaoke.
            </p>
          )}

          {songs.map(song => (
            <article className="ko-track" key={song.id}>
              <Music size={22} />

              <div>
                <strong>{song.title}</strong>
                <small>{song.artist}</small>
              </div>

              <button
                onClick={() => void choose(song)}
                aria-label={`Buscar ${song.title}`}
              >
                <Mic size={20} />
              </button>
            </article>
          ))}

          <div className="kh-pagination">
            <button
              disabled={page === 1 || loading}
              onClick={() => setPage(value => value - 1)}
            >
              Anterior
            </button>

            <span>Pagina {page}</span>

            <button
              disabled={!hasMore || loading}
              onClick={() => setPage(value => value + 1)}
            >
              Proxima
            </button>
          </div>
        </section>

        <section className="ko-panel">
          <h2><Mic size={22} /> Versoes para cantar</h2>

          {!selected && (
            <p>Escolha uma musica do catalogo.</p>
          )}

          {selected && (
            <>
              <strong>{selected.title}</strong>
              <p>{selected.artist}</p>

              {!direct && <div className="kh-source">
                <strong>KANTOU Original</strong>
                <small>{lyricsStatus}</small>
                <small>
                  Instrumental licenciado ainda nao disponivel.
                </small>
              </div>}

              <div className="kh-source">
                <strong>KANTOU Video</strong>
                <small>Versoes pelo YouTube.</small>
              </div>
            </>
          )}

          {searching && <p>Localizando versoes...</p>}

          {videos.map(video => (
            <article className="ko-track" key={video.id}>
              <Play size={22} />

              <div>
                <strong>{video.title}</strong>
                <small>{video.channel}</small>
                <small>{video.duration}</small>
              </div>

              <button
                onClick={() => setCurrent(video)}
                aria-label={`Reproduzir ${video.title}`}
              >
                <Play size={20} />
              </button>
            </article>
          ))}

          <small>
            Pesquise qualquer musica no campo ao lado.
          </small>

          <Link href="/party">
            Abrir festa multiplayer
          </Link>

          <details>
            <summary>Recursos avancados</summary>
            <Link href="/original">
              Gerenciar instrumentais proprios
            </Link>
          </details>
        </section>
      </div>

      {message && <p role="status">{message}</p>}

      <footer>Desenvolvido por Cassiano Calian</footer>
    </main>
  );
}
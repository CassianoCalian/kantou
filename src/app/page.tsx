"use client";

import MusicCatalog from "@/components/catalog/music-catalog";

import { useEffect, useRef, useState } from "react";
import {
  Home, Search, Heart, Users, Trophy, Monitor,
  Music, Mic, Play, Plus, X, Disc, ListMusic,
  ArrowUpRight, ChevronRight, Maximize, ExternalLink
} from "lucide-react";
import { Brand } from "@/components/brand/brand";

type Song = {
  id: string;
  title: string;
  videoId: string;
};

const genres = [
  { name: "Pagode", image: "pagode", color: "#624126" },
  { name: "Sertanejo", image: "sertanejo", color: "#65482e" },
  { name: "Pop", image: "pop", color: "#633e60" },
  { name: "Rock", image: "rock", color: "#4e343b" },
  { name: "MPB", image: "mpb", color: "#354d42" },
  { name: "Internacional", image: "international", color: "#30394e" },
];

const navigation = [
  { name: "Início", icon: Home },
  { name: "Favoritos", icon: Heart },
  { name: "Salas", icon: Users },
  { name: "Ranking", icon: Trophy },
  { name: "Modo TV", icon: Monitor },
];

function getVideoId(value: string) {
  const input = value.trim();

  if (/^[\w-]{11}$/.test(input)) return input;

  try {
    const url = new URL(input);
    let id = "";

    if (url.hostname === "youtu.be") {
      id = url.pathname.split("/")[1];
    } else if (
      ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)
    ) {
      id = url.searchParams.get("v") ||
        url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] || "";
    }

    return /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export default function KaraokeApp() {
  const [section, setSection] = useState("Início");
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [queue, setQueue] = useState<Song[]>([]);
  const [favorites, setFavorites] = useState<Song[]>([]);
  const [current, setCurrent] = useState<Song | null>(null);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(
          "karaoke-reveillon-library"
        );

        if (saved) {
          const data = JSON.parse(saved);

          setQueue(
            Array.isArray(data.queue) ? data.queue : []
          );

          setFavorites(
            Array.isArray(data.favorites)
              ? data.favorites
              : []
          );
        }
      } catch {
        // Mantem o aplicativo funcional se os dados forem invalidos.
      } finally {
        setReady(true);
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready) return;

    try {
      localStorage.setItem(
        "karaoke-reveillon-library",
        JSON.stringify({ queue, favorites })
      );
    } catch {
      // Playback remains available without storage.
    }
  }, [queue, favorites, ready]);

  useEffect(() => {
    function handleVideoSelected(event: Event) {
      const detail = (
        event as CustomEvent<{
          videoId: string;
          title: string;
          play: boolean;
        }>
      ).detail;

      if (
        !detail ||
        typeof detail.title !== "string" ||
        !/^[\w-]{11}$/.test(detail.videoId)
      ) {
        return;
      }

      const song = {
        id: Date.now().toString() + "-" +
          Math.random().toString(36).slice(2),
        title: detail.title,
        videoId: detail.videoId
      };

      if (detail.play) {
        setCurrent(song);
        setMessage("");

        requestAnimationFrame(() => {
          stageRef.current?.scrollIntoView({
            block: "center"
          });
        });
      } else {
        setQueue(previous => [...previous, song]);
        setMessage("Música adicionada à fila.");
      }
    }

    window.addEventListener(
      "kantou:video-selected",
      handleVideoSelected
    );

    return () => {
      window.removeEventListener(
        "kantou:video-selected",
        handleVideoSelected
      );
    };
  }, []);

  function searchMusic(value: string) {
    const clean = value.trim();

    if (clean.length < 2) return;

    window.dispatchEvent(
      new CustomEvent("kantou:search", { detail: clean })
    );

    document.querySelector(".catalog-premium")?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function addSong() {
    const videoId = getVideoId(url);

    if (!videoId) {
      setMessage("Informe um link válido do YouTube.");
      return;
    }

    const song = {
      id: Date.now().toString() + "-" + Math.random().toString(36).slice(2),
      title: title.trim() || "Música selecionada",
      videoId
    };

    setQueue(previous => [...previous, song]);
    setTitle("");
    setUrl("");
    setMessage("Música adicionada à fila.");
  }

  function playSong(song: Song) {
    setCurrent(song);
    setQueue(previous => previous.filter(item => item.id !== song.id));
    setMessage("");

    requestAnimationFrame(() => {
      stageRef.current?.scrollIntoView({ block: "nearest" });
    });
  }

  function toggleFavorite(song: Song) {
    setFavorites(previous =>
      previous.some(item => item.videoId === song.videoId)
        ? previous.filter(item => item.videoId !== song.videoId)
        : [...previous, song]
    );
  }

  async function fullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (stageRef.current?.requestFullscreen) {
        await stageRef.current.requestFullscreen();
      } else {
        setMessage("Use a tela cheia do próprio vídeo neste dispositivo.");
      }
    } catch {
      setMessage("Tela cheia indisponível neste navegador.");
    }
  }

  return (
    <div className={"app-shell " + (section === "Modo TV" ? "tv-mode " : "") + (queueOpen ? "queue-open" : "queue-closed")}>
      <aside className="sidebar">
        <Brand />

        <div className="nav-label">SUA EXPERIÊNCIA</div>

        <nav aria-label="Menu principal">
          {navigation.map(item => (
            <button
              key={item.name}
              className={"nav-item " + (section === item.name ? "selected" : "")}
              onClick={() => setSection(item.name)}
              aria-current={section === item.name ? "page" : undefined}
            >
              <item.icon size={20} strokeWidth={1.6} />
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-edition">
          <Mic size={25} strokeWidth={1.2} />
          <span>KANTOU, BRILHOU!</span>
          <strong>LIVE<br />EXPERIENCE</strong>
          <small>Desenvolvido por Cassiano Calian</small>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            Karaokê <ChevronRight size={13} /> {section}
          </div>
          <div className="premium-top-actions">
  <a href="/music" aria-label="Biblioteca musical">
    <Search size={19} />
  </a>
  <button
    className="premium-queue-toggle"
    aria-expanded={queueOpen}
    onClick={() => setQueueOpen(previous => !previous)}
  >
    <ListMusic size={20} /> Fila <span>{queue.length}</span>
  </button>
</div>
        </header>

        {section === "Início" && (
          <>
                        <section className="welcome premium-hero">
  <div className="premium-beam beam-one" aria-hidden="true" />
  <div className="premium-beam beam-two" aria-hidden="true" />
  <div className="premium-smoke" aria-hidden="true" />
  <div className="premium-microphone" aria-hidden="true" />
  <div className="welcome-content">
    <span className="premium-kicker">
      <Mic size={15} /> KANTOU LIVE EXPERIENCE
    </span>
    <h1>Sua voz.<br /><em>Seu show.</em></h1>
    <p>Toda noite merece uma grande apresentação.</p>

    <div className="premium-hero-actions">
      <a href="/party?join=1" className="gold-button">
        <Users size={19} /> Entrar na festa
      </a>
      <a href="/party" className="outline-button">
        <Mic size={19} /> Criar uma festa
      </a>
    </div>

    <form className="search-box" onSubmit={event => {
      event.preventDefault();
      searchMusic(query);
    }}>
      <Search size={21} />
      <input
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder="Qual música você quer cantar?"
        aria-label="Buscar música ou artista"
      />
      <button className="gold-button" type="submit">
        Buscar <ArrowUpRight size={16} />
      </button>
    </form>

    <div className="premium-library-info">
      <span><Music size={14} /> 20 mil músicas no catálogo</span>
      <a href="/music">Explorar biblioteca <ChevronRight size={14} /></a>
    </div>
  </div>
</section>

            <div className="section-title">
              <div>
                <span className="eyebrow">ENCONTRE SEU RITMO</span>
                <h2>Explore por gênero</h2>
              </div>
              <Music size={23} />
            </div>

            <div className="genre-grid">
              {genres.map(genre => (
                <button
                  key={genre.name}
                  className="genre"
                  style={{
                    backgroundColor: genre.color,
                    backgroundImage:
                      `linear-gradient(0deg,#0c0b0ef5,transparent 95%),url("/images/${genre.image}.webp")`
                  }}
                  onClick={() => searchMusic(genre.name)}
                >
                  <ArrowUpRight size={19} className="genre-arrow" />
                  <strong>{genre.name}</strong>
                </button>
              ))}
            </div>

            <section className="panel">
  <div className="section-title">
    <h2>KANTOU Music</h2>
  </div>
  <p className="muted">
    Encontre musicas e comece a cantar sem baixar arquivos.
  </p>
  <a href="/music" className="gold-button">
    Explorar catalogo KANTOU
  </a>
</section>
<MusicCatalog />
<section className="panel add-panel">
              <div className="section-title">
                <div>
                  <span className="eyebrow">SUA PRÓXIMA APRESENTAÇÃO</span>
                  <h2>Adicionar música</h2>
                </div>
                <Plus size={25} />
              </div>

              <form className="add-form" onSubmit={event => {
                event.preventDefault();
                addSong();
              }}>
                <input
                  value={title}
                  onChange={event => setTitle(event.target.value)}
                  placeholder="Nome da música"
                  aria-label="Nome da música"
                />
                <input
                  value={url}
                  onChange={event => setUrl(event.target.value)}
                  placeholder="Link do YouTube"
                  aria-label="Link do YouTube"
                  required
                />
                <button className="gold-button" type="submit">
                  <Plus size={18} /> Adicionar
                </button>
              </form>
            </section>
          </>
        )}

        {section === "Favoritos" && (
          <section className="panel">
            <div className="section-title">
              <h2>Suas músicas favoritas</h2>
              <Heart size={24} />
            </div>

            {favorites.length === 0 && (
              <p className="muted">Favorite suas músicas durante a reprodução.</p>
            )}

            {favorites.map(song => (
              <div className="track" key={song.videoId}>
                <Music size={18} />
                <span>{song.title}</span>
                <button aria-label="Reproduzir" onClick={() => playSong(song)}>
                  <Play size={20} />
                </button>
                <button aria-label="Remover favorito" onClick={() => toggleFavorite(song)}>
                  <X size={20} />
                </button>
              </div>
            ))}
          </section>
        )}

        {section === "Salas" && (
          <section className="panel feature-panel">
            <Users size={48} strokeWidth={1} />
            <h2>Reúna sua turma.</h2>
            <p>Crie uma festa e convide seus amigos pelo celular.</p>
<a href="/party" className="gold-button">
  Abrir KANTOU Party
</a>
          </section>
        )}

        {section === "Ranking" && (
          <section className="panel feature-panel">
            <Trophy size={48} strokeWidth={1} />
            <h2>Estrelas da noite.</h2>
            <p>Acompanhe o histórico e os resultados disponíveis na sua festa.</p><a href="/party" className="gold-button">Abrir minha festa</a>
          </section>
        )}

        {section === "Modo TV" && (
          <div className="section-title">
            <div>
              <span className="eyebrow">EXPERIÊNCIA CINEMATOGRÁFICA</span>
              <h2>Modo palco</h2>
            </div>
            <Monitor size={26} />
          </div>
        )}

        {message && <p className="status-message" role="status">{message}</p>}

        <section className="panel stage-panel">
          <div className="section-title">
            <div>
              <span className="eyebrow">AGORA NO PALCO</span>
              <h2>{current?.title || "Sua apresentação"}</h2>
            </div>

            <div className="stage-actions">
              {current && (
                <button
                  aria-label="Alternar favorito"
                  onClick={() => toggleFavorite(current)}
                >
                  <Heart
                    size={22}
                    fill={favorites.some(item => item.videoId === current.videoId)
                      ? "currentColor" : "none"}
                  />
                </button>
              )}

              <button aria-label="Tela cheia" onClick={fullscreen}>
                <Maximize size={22} />
              </button>
            </div>
          </div>

          <div className="stage-screen" ref={stageRef}>
            {current ? (
              <iframe
                key={current.id}
                src={`https://www.youtube-nocookie.com/embed/${current.videoId}?autoplay=1&rel=0`}
                title={current.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : (
              <div className="stage-empty">
                <div className="mic-medallion">
                  <Mic size={45} strokeWidth={1} />
                </div>
                <h3>O espetáculo começa com você.</h3>
                <p>Selecione uma música na fila.</p>
              </div>
            )}
          </div>

          {current && (
            <a
              className="external-link"
              href={`https://www.youtube.com/watch?v=${current.videoId}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir no YouTube <ExternalLink size={14} />
            </a>
          )}
        </section>

        <footer className="mobile-credit">
          Desenvolvido por Cassiano Calian
        </footer>
      </main>

      <aside className="queue-panel" aria-label="Fila da noite">
        <div className="queue-title">
          <ListMusic size={22} />
          <h2>Fila da noite</h2>
          <span>{queue.length}</span>
          <button className="premium-queue-close" aria-label="Fechar fila" onClick={() => setQueueOpen(false)}><X size={20} /></button>
        </div>

        {queue.length === 0 ? (
          <div className="queue-empty">
            <Disc size={46} strokeWidth={1} />
            <h3>O palco está esperando</h3>
            <p>Adicione músicas para organizar suas apresentações.</p>
          </div>
        ) : queue.map((song, index) => (
          <div className="track" key={song.id}>
            <small>{String(index + 1).padStart(2, "0")}</small>
            <span>{song.title}</span>
            <button aria-label={`Reproduzir ${song.title}`} onClick={() => playSong(song)}>
              <Play size={18} />
            </button>
            <button
              aria-label={`Remover ${song.title}`}
              onClick={() => setQueue(previous => previous.filter(item => item.id !== song.id))}
            >
              <X size={18} />
            </button>
          </div>
        ))}

        <div className="queue-decoration premium-queue-decoration">
          <span>KANTOU</span>
          <p>Uma noite.<br />Infinitas vozes.</p>
        </div>
      </aside>

      <div className="bottom-player">
        <div className={"record-art " + (current ? "record-active" : "")}>
          <Disc size={32} strokeWidth={1.2} />
        </div>

        <div className="current-track">
          <strong>{current?.title || "Nenhuma música selecionada"}</strong>
          <small>{current ? "Agora no palco" : "Escolha sua primeira música"}</small>
        </div>

        <button
          className="outline-button tv-button"
          onClick={() => setSection(section === "Modo TV" ? "Início" : "Modo TV")}
        >
          <Monitor size={19} />
          {section === "Modo TV" ? "Sair do palco" : "Modo TV"}
        </button>

        <button
          className="gold-button"
          disabled={!queue.length}
          onClick={() => queue[0] && playSong(queue[0])}
        >
          <Play size={18} />
          {current ? "Próxima" : "Começar"}
        </button>
      </div>
    </div>
  );
}
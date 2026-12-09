import { rateLimit } from "@/lib/api-rate-limit";
import { NextRequest, NextResponse } from "next/server";

type Lyrics = {
  id: number;
  trackName: string;
  artistName: string;
  duration: number;
  instrumental: boolean;
  syncedLyrics: string | null;
};

const cache = new Map<string, {
  expires: number;
  data: Lyrics | null;
}>();

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, "lyrics", 20);
  if (limited) return limited;

  const title = request.nextUrl.searchParams.get("title")?.trim();
  const artist = request.nextUrl.searchParams.get("artist")?.trim();

  if (!title || !artist || title.length > 250 || artist.length > 150) {
    return NextResponse.json(
      { error: "Parametros invalidos." },
      { status: 400 }
    );
  }

  const key = `${artist}|${title}`.toLowerCase();
  const cached = cache.get(key);

  if (cached && cached.expires > Date.now()) {
    return NextResponse.json({ lyrics: cached.data });
  }

  try {
    const url = new URL("https://lrclib.net/api/search");

    url.searchParams.set("track_name", title);
    url.searchParams.set("artist_name", artist);

    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "KANTOU/1.0"
      },
      signal: AbortSignal.timeout(10000),
      cache: "no-store"
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Servico de letras indisponivel." },
        { status: 503 }
      );
    }

    const results = await response.json() as Lyrics[];

    const normalize = (value: string) =>
      value.normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    const match = results.find(item =>
      normalize(item.trackName) === normalize(title) &&
      normalize(item.artistName) === normalize(artist) &&
      Boolean(item.syncedLyrics) &&
      !item.instrumental
    );

    const data = match ? {
      id: match.id,
      trackName: match.trackName,
      artistName: match.artistName,
      duration: match.duration,
      instrumental: match.instrumental,
      syncedLyrics: match.syncedLyrics
    } : null;

    if (cache.size >= 300) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }

    cache.set(key, {
      data,
      expires: Date.now() + 3600000
    });

    return NextResponse.json({ lyrics: data });
  } catch {
    return NextResponse.json(
      { error: "Nao foi possivel consultar as letras." },
      { status: 503 }
    );
  }
}
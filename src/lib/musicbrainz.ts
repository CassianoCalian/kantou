import type {
  CatalogSong,
  CatalogResponse
} from "@/types/catalog";

export type SearchMode = "all" | "artist" | "title";

type Recording = {
  id: string;
  title: string;
  score?: number;
  length?: number;
  "first-release-date"?: string;
  "artist-credit"?: {
    name: string;
    joinphrase?: string;
  }[];
};

type MusicBrainzResponse = {
  count: number;
  recordings: Recording[];
};

const cache = new Map<
  string,
  { expires: number; data: CatalogResponse }
>();

const pending = new Map<string, Promise<CatalogResponse>>();

const CACHE_TTL = 30 * 60 * 1000;
const MAX_CACHE = 500;

let lastRequest = 0;
let waiting = 0;
let requestChain: Promise<unknown> = Promise.resolve();

function sleep(ms: number) {
  return new Promise<void>(resolve => setTimeout(resolve, ms));
}

function schedule<T>(task: () => Promise<T>): Promise<T> {
  if (waiting >= 8) {
    return Promise.reject(new Error("BUSY"));
  }

  waiting++;

  const next = requestChain.then(async () => {
    try {
      return await task();
    } finally {
      waiting--;
    }
  });

  requestChain = next.catch(() => undefined);

  return next;
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function escapeQuery(value: string) {
  return value.replace(
    /[+\-!(){}\[\]^"~*?:\\/&|]/g,
    "\\$&"
  );
}

function artistName(recording: Recording) {
  return recording["artist-credit"]
    ?.map(credit => credit.name + (credit.joinphrase || ""))
    .join("") || "Artista desconhecido";
}

function canonicalTitle(title: string) {
  return normalize(title)
    .replace(
      /\s*[\[(](ao vivo|live|remaster(?:ed)?|acoustic|acustico|radio edit|album version)(?:[^\])]*?)[\])]/gi,
      ""
    )
    .trim();
}

function isUnwanted(title: string) {
  return /\b(megamix|mashup|medley|pot-pourri|interview|entrevista|soundcheck|rehearsal|karaoke)\b/i.test(
    normalize(title)
  );
}

function relevance(recording: Recording, query: string) {
  const title = normalize(recording.title);
  const artist = normalize(artistName(recording));
  const search = normalize(query);

  let score = recording.score || 0;

  if (artist === search) score += 200;
  else if (artist.includes(search)) score += 90;

  if (title === search) score += 150;
  else if (title.includes(search)) score += 35;

  if (recording.length) score += 10;
  if (recording["first-release-date"]) score += 10;

  if (isUnwanted(recording.title)) score -= 300;

  return score;
}

async function requestMusicBrainz(
  params: URLSearchParams
): Promise<MusicBrainzResponse> {
  const delays = [0, 2000, 5000];

  for (let attempt = 0; attempt < delays.length; attempt++) {
    if (delays[attempt]) {
      await sleep(delays[attempt]);
    }

    const wait = Math.max(
      0,
      1500 - (Date.now() - lastRequest)
    );

    if (wait) await sleep(wait);

    lastRequest = Date.now();

    try {
      const response = await fetch(
        `https://musicbrainz.org/ws/2/recording/?${params}`,
        {
          headers: {
            "User-Agent": "Kantou/0.2 (personal-development)",
            Accept: "application/json"
          },
          signal: AbortSignal.timeout(10000),
          cache: "no-store"
        }
      );

      if (response.ok) {
        return await response.json();
      }

      if (
        response.status !== 429 &&
        response.status !== 502 &&
        response.status !== 503 &&
        response.status !== 504
      ) {
        throw new Error(`UPSTREAM_FATAL_${response.status}`);
      }

      const retryAfter = response.headers.get("Retry-After");

      if (retryAfter && attempt < delays.length - 1) {
        const seconds = Number(retryAfter);
        const retryMs = Number.isFinite(seconds)
          ? seconds * 1000
          : Date.parse(retryAfter) - Date.now();

        if (retryMs > 10000) {
          throw new Error("UPSTREAM_FATAL_RATE_LIMIT");
        }

        if (retryMs > 0) await sleep(retryMs);
      }
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith("UPSTREAM_FATAL")
      ) {
        throw error;
      }

      if (attempt === delays.length - 1) {
        throw error;
      }
    }
  }

  throw new Error("UPSTREAM_UNAVAILABLE");
}

export async function searchCatalog(
  query: string,
  offset = 0,
  limit = 24,
  mode: SearchMode = "all"
): Promise<CatalogResponse> {
  const normalized = query.trim().slice(0, 100);

  const key = JSON.stringify([
    normalize(normalized),
    offset,
    limit,
    mode
  ]);

  const cached = cache.get(key);

  if (cached && cached.expires > Date.now()) {
    return cached.data;
  }

  const existing = pending.get(key);

  if (existing) return existing;

  const task = schedule(async () => {
    const escaped = escapeQuery(normalized);

    let expression = "";

    if (mode === "artist") {
      expression = `artist:"${escaped}"`;
    } else if (mode === "title") {
      expression = `recording:"${escaped}"`;
    } else {
      expression =
        `(artist:"${escaped}" OR recording:"${escaped}")`;
    }

    const params = new URLSearchParams({
      query: expression,
      fmt: "json",
      limit: String(limit),
      offset: String(offset)
    });

    const data = await requestMusicBrainz(params);

    const recordings = [...(data.recordings || [])]
      .filter(item => !isUnwanted(item.title))
      .filter(item => {
        if (mode !== "artist") return true;

        return normalize(artistName(item))
          .includes(normalize(normalized));
      })
      .sort(
        (a, b) =>
          relevance(b, normalized) -
          relevance(a, normalized)
      );

    const seen = new Set<string>();
    const songs: CatalogSong[] = [];

    for (const recording of recordings) {
      const artist = artistName(recording);

      const uniqueKey =
        normalize(artist) + "::" +
        canonicalTitle(recording.title);

      if (seen.has(uniqueKey)) continue;

      seen.add(uniqueKey);

      songs.push({
        id: recording.id,
        title: recording.title,
        artist,
        duration: recording.length
          ? Math.round(recording.length / 1000)
          : null,
        releaseDate:
          recording["first-release-date"] || null,
        source: "musicbrainz",
        playbackStatus: "unverified"
      });
    }

    const result: CatalogResponse = {
      songs,
      total: data.count,
      offset,
      limit,
      hasMore: offset + limit < data.count
    };

    if (cache.size >= MAX_CACHE) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }

    cache.set(key, {
      expires: Date.now() + CACHE_TTL,
      data: result
    });

    return result;
  });

  pending.set(key, task);

  try {
    return await task;
  } finally {
    pending.delete(key);
  }
}
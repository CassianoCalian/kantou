import "server-only";

import type { KaraokeVideo } from "@/types/video";

type SearchItem = {
  id: { videoId?: string };
};

type VideoItem = {
  id: string;
  snippet: {
    title: string;
    channelTitle: string;
    thumbnails?: {
      medium?: { url: string };
      default?: { url: string };
    };
  };
  contentDetails?: {
    duration?: string;
    regionRestriction?: {
      allowed?: string[];
      blocked?: string[];
    };
  };
  status?: {
    embeddable?: boolean;
    privacyStatus?: string;
  };
};

const cache = new Map<
  string,
  { expires: number; videos: KaraokeVideo[] }
>();

const pending = new Map<
  string,
  Promise<KaraokeVideo[]>
>();

const recentSearches: number[] = [];

function formatDuration(value: string) {
  const match = value.match(
    /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/
  );

  if (!match) return "--:--";

  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);

  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    : `${minutes}:${String(seconds).padStart(2, "0")}`;
}

async function youtubeRequest<T>(
  endpoint: string,
  params: URLSearchParams
): Promise<T> {
  const key = process.env.YOUTUBE_API_KEY;

  if (!key) {
    throw new Error("YOUTUBE_NOT_CONFIGURED");
  }

  params.set("key", key);

  let response: Response;

  try {
    response = await fetch(
      `https://www.googleapis.com/youtube/v3/${endpoint}?${params}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(12000)
      }
    );
  } catch {
    throw new Error("YOUTUBE_NETWORK");
  }

  if (!response.ok) {
    if (response.status === 403 || response.status === 429) {
      throw new Error("YOUTUBE_LIMIT_OR_PERMISSION");
    }

    if (response.status === 400 || response.status === 401) {
      throw new Error("YOUTUBE_CONFIGURATION");
    }

    throw new Error("YOUTUBE_UNAVAILABLE");
  }

  return response.json();
}

export async function searchKaraoke(
  query: string
): Promise<KaraokeVideo[]> {
  const clean = query.trim().replace(/\s+/g, " ");

  const cacheKey = clean.toLowerCase();

  const cached = cache.get(cacheKey);

  if (cached && cached.expires > Date.now()) {
    return cached.videos;
  }

  const existing = pending.get(cacheKey);

  if (existing) return existing;

  const now = Date.now();

  while (
    recentSearches.length &&
    recentSearches[0] < now - 60000
  ) {
    recentSearches.shift();
  }

  if (recentSearches.length >= 6) {
    throw new Error("KANTOU_RATE_LIMIT");
  }

  recentSearches.push(now);

  const task = (async () => {
    const search = await youtubeRequest<{
      items?: SearchItem[];
    }>(
      "search",
      new URLSearchParams({
        part: "snippet",
        type: "video",
        q: `${clean} karaoke`,
        maxResults: "12",
        videoEmbeddable: "true",
        videoSyndicated: "true",
        regionCode: "BR",
        relevanceLanguage: "pt"
      })
    );

    const ids = [...new Set(
      (search.items || [])
        .map(item => item.id.videoId)
        .filter((id): id is string => Boolean(id))
    )];

    if (!ids.length) return [];

    const details = await youtubeRequest<{
      items?: VideoItem[];
    }>(
      "videos",
      new URLSearchParams({
        part: "snippet,contentDetails,status",
        id: ids.join(",")
      })
    );

    const videos: KaraokeVideo[] = [];

    for (const id of ids) {
      const video = details.items?.find(
        item => item.id === id
      );

      if (!video?.status?.embeddable) continue;

      if (video.status.privacyStatus !== "public") {
        continue;
      }

      const region =
        video.contentDetails?.regionRestriction;

      if (region?.blocked?.includes("BR")) continue;

      if (
        region?.allowed &&
        !region.allowed.includes("BR")
      ) {
        continue;
      }

      videos.push({
        id: video.id,
        title: video.snippet.title,
        channel: video.snippet.channelTitle,
        thumbnail:
          video.snippet.thumbnails?.medium?.url ||
          video.snippet.thumbnails?.default?.url ||
          `https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`,
        duration: formatDuration(
          video.contentDetails?.duration || ""
        )
      });
    }

    if (cache.size >= 300) {
      const oldest = cache.keys().next().value;

      if (oldest) cache.delete(oldest);
    }

    cache.set(cacheKey, {
      expires: Date.now() + 60 * 60 * 1000,
      videos
    });

    return videos;
  })();

  pending.set(cacheKey, task);

  try {
    return await task;
  } finally {
    pending.delete(cacheKey);
  }
}
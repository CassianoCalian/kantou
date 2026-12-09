import { rateLimit } from "@/lib/api-rate-limit";
import { NextRequest, NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

import type { CatalogSong } from "@/types/catalog";

type LibrarySong = CatalogSong & {
  artistId: string;
  genre: string;
  market: "BR" | "INT";
};

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, "library", 60);
  if (limited) return limited;

  const params = request.nextUrl.searchParams;

  const query = normalize(
    (params.get("q") || "").slice(0, 100)
  );

  const genre = params.get("genre") || "";
  const market = params.get("market") || "";
  const decade = params.get("decade") || "";

  const page = Number(params.get("page") || "1");
  const limit = Number(params.get("limit") || "24");

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 1000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50
  ) {
    return NextResponse.json(
      { error: "Paginação inválida." },
      { status: 400 }
    );
  }

  try {
    const file = await readFile(
      path.join(process.cwd(), "data", "library.json"),
      "utf8"
    );

    const library: LibrarySong[] = JSON.parse(file);

    const filtered = library.filter(song => {
      if (genre && song.genre !== genre) return false;
      if (market && song.market !== market) return false;

      if (decade) {
        const year = Number(song.releaseDate?.slice(0, 4));

        if (
          !year ||
          Math.floor(year / 10) * 10 !== Number(decade)
        ) {
          return false;
        }
      }

      if (!query) return true;

      const searchable = normalize(
        `${song.title} ${song.artist}`
      );

      return query.split(/\s+/).every(
        word => searchable.includes(word)
      );
    });

    const offset = (page - 1) * limit;

    return NextResponse.json(
      {
        songs: filtered.slice(offset, offset + limit),
        total: filtered.length,
        libraryTotal: library.length,
        target: 20000,
        page,
        limit,
        hasMore: offset + limit < filtered.length
      },
      {
        headers: {
          "Content-Type": "application/json; charset=utf-8"
        }
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Biblioteca ainda indisponível." },
      { status: 503 }
    );
  }
}
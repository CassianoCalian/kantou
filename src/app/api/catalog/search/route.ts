import { rateLimit } from "@/lib/api-rate-limit";
import { NextRequest, NextResponse } from "next/server";
import {
  searchCatalog,
  type SearchMode
} from "@/lib/musicbrainz";

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, "catalog", 15);
  if (limited) return limited;

  const params = request.nextUrl.searchParams;

  const query = (params.get("q") || "").trim();
  const offset = Number(params.get("offset") || "0");
  const limit = Number(params.get("limit") || "24");
  const mode = params.get("mode") || "all";

  const headers = {
    "Content-Type": "application/json; charset=utf-8"
  };

  if (query.length < 2 || query.length > 100) {
    return NextResponse.json(
      { error: "Informe entre 2 e 100 caracteres." },
      { status: 400, headers }
    );
  }

  if (
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset > 1000 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50 ||
    !["all", "artist", "title"].includes(mode)
  ) {
    return NextResponse.json(
      { error: "Parametros invalidos." },
      { status: 400, headers }
    );
  }

  try {
    const result = await searchCatalog(
      query,
      offset,
      limit,
      mode as SearchMode
    );

    return NextResponse.json(result, { headers });
  } catch (error) {
    const busy =
      error instanceof Error &&
      error.message === "BUSY";

    console.warn(
      "[catalog]",
      error instanceof Error
        ? error.message
        : "UNKNOWN"
    );

    return NextResponse.json(
      {
        error: busy
          ? "Catalogo ocupado. Tente novamente."
          : "Fonte musical temporariamente indisponivel."
      },
      {
        status: busy ? 429 : 503,
        headers: {
          ...headers,
          "Retry-After": "10"
        }
      }
    );
  }
}
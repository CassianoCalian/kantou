import "server-only";

import { NextRequest, NextResponse } from "next/server";

type Entry = {
  count: number;
  expires: number;
};

const buckets = new Map<string, Entry>();

export function rateLimit(
  request: NextRequest,
  scope: string,
  limit: number,
  windowMs = 60000
): NextResponse | null {
  const now = Date.now();

  for (const [key, entry] of buckets) {
    if (entry.expires <= now) buckets.delete(key);
  }

  const ip =
    request.headers.get("x-forwarded-for")
      ?.split(",")[0]?.trim() || "unknown";

  const key = `${scope}:${ip}`;
  let entry = buckets.get(key);

  if (!entry) {
    if (buckets.size >= 10000) {
      return NextResponse.json(
        { error: "Servico temporariamente ocupado." },
        { status: 503 }
      );
    }

    entry = { count: 0, expires: now + windowMs };
    buckets.set(key, entry);
  }

  if (entry.count >= limit) {
    return NextResponse.json(
      { error: "Muitas consultas. Aguarde alguns segundos." },
      {
        status: 429,
        headers: {
          "Retry-After": String(
            Math.max(1, Math.ceil((entry.expires - now) / 1000))
          )
        }
      }
    );
  }

  entry.count += 1;
  return null;
}
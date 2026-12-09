import { rateLimit } from "@/lib/api-rate-limit";
import { NextRequest, NextResponse } from "next/server";
import { searchKaraoke } from "@/lib/youtube";

export async function GET(request: NextRequest) {
  const limited = rateLimit(request, "videos", 8);
  if (limited) return limited;

  const query = (
    request.nextUrl.searchParams.get("q") || ""
  ).trim();

  if (query.length < 2 || query.length > 180) {
    return NextResponse.json(
      { error: "Pesquisa inválida." },
      { status: 400 }
    );
  }

  try {
    const videos = await searchKaraoke(query);

    return NextResponse.json({ videos });
  } catch (error) {
    const code =
      error instanceof Error ? error.message : "UNKNOWN";

    const messages: Record<string, string> = {
      YOUTUBE_NOT_CONFIGURED:
        "O serviço musical ainda não foi configurado.",
      YOUTUBE_LIMIT_OR_PERMISSION:
        "Limite de consultas ou permissão da API. Tente novamente mais tarde.",
      YOUTUBE_CONFIGURATION:
        "A configuração do serviço musical precisa ser revisada.",
      KANTOU_RATE_LIMIT:
        "Muitas pesquisas. Aguarde um minuto.",
      YOUTUBE_NETWORK:
        "Não foi possível conectar ao serviço musical."
    };

    return NextResponse.json(
      {
        error:
          messages[code] ||
          "Serviço musical temporariamente indisponível.",
        code: messages[code] ? code : "YOUTUBE_UNAVAILABLE"
      },
      {
        status: code === "KANTOU_RATE_LIMIT" ? 429 : 503
      }
    );
  }
}
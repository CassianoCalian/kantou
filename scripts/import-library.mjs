import fs from "node:fs/promises";
import path from "node:path";

const folder = path.resolve("data");
const libraryFile = path.join(folder, "library.json");
const progressFile = path.join(folder, "import-progress.json");

const target = 20000;
const batchLimit = Math.max(
  1,
  Math.min(2000, Number(process.argv[2]) || 500)
);

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

function normalize(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function songKey(artist, title) {
  return normalize(artist) + "::" +
    normalize(title)
      .replace(
        /\s*[\[(](ao vivo|live|remaster(?:ed)?|acoustic|radio edit)[^\])]*[\])]/gi,
        ""
      )
      .trim();
}

function unwanted(title) {
  return /\b(remix|megamix|mashup|medley|pot-pourri|interview|entrevista|commentary|karaoke|rehearsal|soundcheck)\b/i
    .test(normalize(title));
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

async function saveJson(file, data) {
  const temporary = file + ".tmp";
  await fs.writeFile(temporary, JSON.stringify(data), "utf8");
  await fs.rename(temporary, file);
}

const artists = await readJson(
  path.join(folder, "artists.json"),
  []
);

const library = await readJson(libraryFile, []);
const progress = await readJson(progressFile, {});

const seen = new Set(
  library.map(song => songKey(song.artist, song.title))
);

const seenIds = new Set(
  library.map(song => song.id)
);

const initialCount = library.length;

const contact = process.env.MUSICBRAINZ_CONTACT;

if (!contact) {
  throw new Error("MUSICBRAINZ_CONTACT nao configurado.");
}

let lastRequest = 0;

async function request(endpoint, params) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const wait = Math.max(
      0,
      1600 - (Date.now() - lastRequest)
    );

    await sleep(wait);

    if (attempt) await sleep(attempt * 4000);

    lastRequest = Date.now();

    let response;

    try {
      response = await fetch(
        `https://musicbrainz.org/ws/2/${endpoint}?${new URLSearchParams(params)}`,
        {
          headers: {
            "User-Agent": `Kantou/1.0 (${contact})`,
            Accept: "application/json"
          },
          signal: AbortSignal.timeout(15000)
        }
      );
    } catch (error) {
      if (attempt === 2) throw error;
      continue;
    }

    if (response.ok) return response.json();

    if (![429, 502, 503, 504].includes(response.status)) {
      throw new Error(`HTTP ${response.status}`);
    }

    const retry = response.headers.get("Retry-After");

    if (retry) {
      const seconds = Number(retry);

      const delay = Number.isFinite(seconds)
        ? seconds * 1000
        : Date.parse(retry) - Date.now();

      if (delay > 60000) {
        throw new Error("Fonte solicitou espera prolongada.");
      }

      if (delay > 0) await sleep(delay);
    }
  }

  throw new Error("Fonte temporariamente indisponivel.");
}

async function resolveArtist(seed) {
  const escaped = seed.name.replace(
    /[+\-!(){}\[\]^"~*?:\\/&|]/g,
    "\\$&"
  );

  const data = await request("artist", {
    query: `artist:"${escaped}"`,
    fmt: "json",
    limit: "25"
  });

  const exact = (data.artists || []).filter(
    artist =>
      normalize(artist.name) === normalize(seed.name)
  );

  if (exact.length === 1) return exact[0].id;

  if (seed.market === "BR") {
    const brazilian = exact.filter(
      artist => artist.country === "BR"
    );

    if (brazilian.length === 1) {
      return brazilian[0].id;
    }
  }

  return null;
}

async function save() {
  await saveJson(libraryFile, library);
  await saveJson(progressFile, progress);
}

const stopAt = Math.min(
  target,
  initialCount + batchLimit
);

let failures = 0;
let ambiguous = 0;
let importedArtists = 0;

console.log("Biblioteca inicial:", initialCount);
console.log("Meta total:", target);
console.log("Limite deste lote:", batchLimit);

for (const seed of artists) {
  if (library.length >= stopAt) break;

  const key = normalize(seed.name);

  const state = progress[key] || {
    artistId: null,
    offset: 0,
    completed: false
  };

  if (state.completed) continue;

  try {
    if (!state.artistId) {
      state.artistId = await resolveArtist(seed);
    }

    if (!state.artistId) {
      ambiguous++;
      console.log("Revisar artista:", seed.name);
      continue;
    }

    const data = await request("recording", {
      artist: state.artistId,
      fmt: "json",
      limit: "100",
      offset: String(state.offset)
    });

    const recordings = data.recordings || [];
    let processed = 0;
    let added = 0;

    for (const recording of recordings) {
      if (library.length >= stopAt) break;

      processed++;

      if (!recording.id || !recording.title) continue;
      if (unwanted(recording.title)) continue;

      const unique = songKey(seed.name, recording.title);

      if (seen.has(unique)) continue;
      if (seenIds.has(recording.id)) continue;

      seen.add(unique);
      seenIds.add(recording.id);

      library.push({
        id: recording.id,
        title: recording.title,
        artist: seed.name,
        artistId: state.artistId,
        genre: seed.genre,
        market: seed.market,
        duration: recording.length
          ? Math.round(recording.length / 1000)
          : null,
        releaseDate:
          recording["first-release-date"] || null,
        source: "musicbrainz",
        playbackStatus: "unverified"
      });

      added++;
    }

    state.offset += processed;

    state.completed =
      processed === recordings.length &&
      (
        recordings.length === 0 ||
        state.offset >= (data["recording-count"] ?? Infinity)
      );

    progress[key] = state;

    await save();

    importedArtists++;

    console.log(
      `${seed.name}: +${added} | Total: ${library.length}`
    );

    failures = 0;
  } catch (error) {
    console.log(
      `Falha em ${seed.name}: ${error.message}`
    );

    failures++;

    if (failures >= 3) {
      console.log("Pausa por instabilidade da fonte.");
      break;
    }
  }
}

await save();

const genres = {};

for (const song of library) {
  genres[song.genre] = (genres[song.genre] || 0) + 1;
}

console.log("\n===== RELATORIO DA BIBLIOTECA =====");
console.log("Novas musicas:", library.length - initialCount);
console.log("Total persistido:", library.length);
console.log("Meta:", target);
console.log("Artistas processados:", importedArtists);
console.log("Artistas para revisao:", ambiguous);
console.log("Generos:", JSON.stringify(genres));
console.log("Arquivo:", libraryFile);
console.log("Videos consultados no YouTube: 0");
console.log("Progresso salvo.");
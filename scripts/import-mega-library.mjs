import fs from "node:fs";
import path from "node:path";

const TARGET = 20000;
const PAGE_SIZE = 100;
const MAX_PER_ARTIST = 180;

const root = process.cwd();
const libraryPath = path.join(root, "data", "library.json");
const progressPath = path.join(root, "data", "mega-progress.json");

const contact = process.env.MUSICBRAINZ_CONTACT;

if (!contact) {
  throw new Error("MUSICBRAINZ_CONTACT obrigatorio.");
}

const groups = [
  ["Sertanejo", "BR", `
    Jorge & Mateus|Henrique & Juliano|Maiara & Maraisa|
    Marilia Mendonca|Gusttavo Lima|Luan Santana|
    Ze Neto & Cristiano|Bruno & Marrone|Leonardo|
    Zeze Di Camargo & Luciano|Chitaozinho & Xororo|
    Daniel|Eduardo Costa|Guilherme & Santiago|
    Matheus & Kauan|Israel & Rodolffo|Simone Mendes|
    Ana Castela|Hugo & Guilherme|Murilo Huff|
    Cristiano Araujo|Naiara Azevedo|Paula Fernandes|
    Fernando & Sorocaba|Victor & Leo|Joao Bosco & Vinicius|
    Michel Telo|Gian & Giovani|Rio Negro & Solimoes|
    Cesar Menotti & Fabiano|Joao Neto & Frederico
  `],

  ["Pagode", "BR", `
    Sorriso Maroto|Exaltasamba|Thiaguinho|Péricles|
    Belo|Turma do Pagode|Pixote|Ferrugem|Dilsinho|
    Menos é Mais|Mumuzinho|Grupo Revelação|
    Raça Negra|Só Pra Contrariar|Katinguelê|
    Negritude Junior|Art Popular|Os Travessos|
    Jeito Moleque|Inimigos da HP|Grupo Clareou|
    Grupo Bom Gosto|Suel|Tiee|Rodriguinho|
    Pique Novo|Grupo Tá Na Mente|Doce Encontro
  `],

  ["Samba", "BR", `
    Zeca Pagodinho|Arlindo Cruz|Jorge Aragão|
    Martinho da Vila|Beth Carvalho|Alcione|
    Fundo de Quintal|Dona Ivone Lara|Clara Nunes|
    Paulinho da Viola|Cartola|Nelson Cavaquinho|
    João Nogueira|Diogo Nogueira|Leci Brandão|
    Bezerra da Silva|Agepê|Dicró|Sombrinha
  `],

  ["MPB", "BR", `
    Caetano Veloso|Gilberto Gil|Gal Costa|
    Maria Bethânia|Chico Buarque|Milton Nascimento|
    Elis Regina|Djavan|Marisa Monte|Nando Reis|
    Ana Carolina|Adriana Calcanhotto|Vanessa da Mata|
    Seu Jorge|Jorge Ben Jor|Tim Maia|Cássia Eller|
    Zélia Duncan|Maria Gadú|Lenine|Alceu Valença|
    Zé Ramalho|Geraldo Azevedo|Elba Ramalho|
    Oswaldo Montenegro|Toquinho|Vinicius de Moraes|
    João Gilberto|Tom Jobim|Belchior|Fagner|
    Gonzaguinha|Chico César|Flávio Venturini
  `],

  ["Pop Nacional", "BR", `
    Anitta|Ludmilla|Luísa Sonza|Pabllo Vittar|
    IZA|Gloria Groove|Jão|Melim|ANAVITÓRIA|
    Sandy|Sandy & Junior|Rouge|Wanessa Camargo|
    Kelly Key|Claudinho & Buchecha|Jota Quest|
    Skank|Lulu Santos|Kid Abelha|Capital Inicial|
    Marina Lima|Kell Smith|Vitor Kley|
    Tiago Iorc|Lagum|Duda Beat|Pitty|
    Marina Sena|Pocah|Lexa
  `],

  ["Rock Nacional", "BR", `
    Legião Urbana|Charlie Brown Jr.|Titãs|
    Os Paralamas do Sucesso|Engenheiros do Hawaii|
    Barão Vermelho|Cazuza|Raul Seixas|
    RPM|O Rappa|Planet Hemp|CPM 22|
    Detonautas Roque Clube|NX Zero|Fresno|
    Los Hermanos|Raimundos|Mamonas Assassinas|
    Biquini Cavadão|Nenhum de Nós|Ira!|
    Ultraje a Rigor|Os Mutantes|Sepultura|
    Angra|Tihuana|Pato Fu|Cachorro Grande
  `],

  ["Gospel", "BR", `
    Aline Barros|Fernanda Brum|Diante do Trono|
    Anderson Freire|Bruna Karla|Cassiane|
    Damares|Gabriela Rocha|Isadora Pompeo|
    Midian Lima|Kemuel|Morada|Preto no Branco|
    Ministério Apascentar de Louvor|
    Oficina G3|Resgate|Kleber Lucas|
    Régis Danese|Eyshila|Jamily|Sarah Farias|
    Eli Soares|Paulo César Baruk|Thalles Roberto|
    Shirley Carvalhaes|Lauriete
  `],

  ["Funk", "BR", `
    MC Marcinho|MC Leozinho|MC Sapão|
    MC Koringa|MC Guimê|MC Livinho|
    MC Kevinho|MC Hariel|MC Ryan SP|
    MC Cabelinho|MC Daniel|MC Don Juan|
    MC Davi|MC Pedrinho|MC G15|
    MC Carol|Tati Quebra Barraco|
    Bonde do Tigrão|Bonde das Maravilhas|
    MC Kátia|Valesca Popozuda|MC Rebecca
  `],

  ["Forró e Piseiro", "BR", `
    Wesley Safadão|Xand Avião|Aviões do Forró|
    Calcinha Preta|Mastruz com Leite|
    Magníficos|Limão com Mel|Cavaleiros do Forró|
    Falamansa|Dominguinhos|Luiz Gonzaga|
    João Gomes|Tarcísio do Acordeon|
    Zé Vaqueiro|Nattan|Barões da Pisadinha|
    Dorgival Dantas|Solange Almeida|
    Banda Líbanos|Banda Djavú|
    Saia Rodada|Forró do Muído
  `],

  ["Axé", "BR", `
    Ivete Sangalo|Claudia Leitte|Daniela Mercury|
    Chiclete com Banana|Banda Eva|Asa de Águia|
    É o Tchan|Terra Samba|Olodum|
    Timbalada|Netinho|Bell Marques|
    Margareth Menezes|Carlinhos Brown|
    Babado Novo|Psirico|Parangolé
  `],

  ["Românticas", "BR", `
    Roberto Carlos|Erasmo Carlos|Fábio Jr.|
    José Augusto|Amado Batista|Reginaldo Rossi|
    Wando|Odair José|Nelson Ned|Agnaldo Timóteo|
    Agnaldo Rayol|Jerry Adriani|Wanderléa|
    Sidney Magal|Beto Barbosa|Peninha|
    Roupa Nova|Yahoo|Dalto|Byafra
  `],

  ["Pop Internacional", "INT", `
    Taylor Swift|Adele|Beyoncé|Rihanna|
    Lady Gaga|Bruno Mars|Ed Sheeran|
    Ariana Grande|Dua Lipa|Billie Eilish|
    Justin Bieber|Justin Timberlake|
    Britney Spears|Christina Aguilera|
    Madonna|Michael Jackson|Whitney Houston|
    Mariah Carey|Céline Dion|Katy Perry|
    Miley Cyrus|Selena Gomez|Demi Lovato|
    Olivia Rodrigo|Sabrina Carpenter|
    Shawn Mendes|Harry Styles|One Direction|
    Backstreet Boys|NSYNC|Spice Girls|
    ABBA|Bee Gees|George Michael|
    Elton John|Phil Collins|Sam Smith|
    The Weeknd|Sia|Pink|Kelly Clarkson|
    Alicia Keys|Jennifer Lopez|Usher|
    Ne-Yo|Jason Derulo|Avril Lavigne|
    Lana Del Rey|Imagine Dragons|
    Jonas Brothers|Westlife|Robbie Williams|
    Tina Turner|Cher|Stevie Wonder|
    Lionel Richie|Prince|Diana Ross|
    Aretha Franklin|Donna Summer
  `],

  ["Rock Internacional", "INT", `
    Queen|The Beatles|The Rolling Stones|
    Bon Jovi|Guns N' Roses|Aerosmith|
    Nirvana|Pearl Jam|Foo Fighters|
    Red Hot Chili Peppers|Linkin Park|
    Green Day|Oasis|Coldplay|U2|
    Metallica|AC/DC|Iron Maiden|
    Black Sabbath|Pink Floyd|Led Zeppelin|
    The Doors|The Police|Dire Straits|
    Scorpions|R.E.M.|The Cranberries|
    Evanescence|Paramore|My Chemical Romance|
    Fall Out Boy|Panic! at the Disco|
    Arctic Monkeys|The Killers|
    Radiohead|Fleetwood Mac|Eagles|
    Journey|Survivor|Europe|Bryan Adams|
    Bruce Springsteen|David Bowie|
    Creed|Nickelback|The Cure|
    Simple Plan|Blink-182|The Offspring
  `],

  ["Latina", "INT", `
    Shakira|Ricky Martin|Enrique Iglesias|
    Luis Miguel|Alejandro Sanz|Marc Anthony|
    Juanes|Maluma|J Balvin|Bad Bunny|
    Karol G|Daddy Yankee|Don Omar|
    Romeo Santos|Aventura|Chayanne|
    Cristian Castro|Thalía|Paulina Rubio|
    Gloria Estefan|Selena|RBD|
    Reik|Camila|Sin Bandera|Maná|
    Julieta Venegas|Natalia Lafourcade|
    Mon Laferte|Carlos Vives|Ricardo Arjona|
    Juan Gabriel|José José|Ana Gabriel|
    Rocío Dúrcal|Vicente Fernández
  `],

  ["Clássicos Internacionais", "INT", `
    Elvis Presley|Frank Sinatra|Nat King Cole|
    Louis Armstrong|Ella Fitzgerald|
    Etta James|Ray Charles|Paul Anka|
    Neil Diamond|Tom Jones|Carpenters|
    Simon & Garfunkel|Air Supply|
    Chicago|Toto|Roxette|Cyndi Lauper|
    a-ha|Duran Duran|Depeche Mode|
    Pet Shop Boys|Culture Club|
    Richard Marx|Michael Bolton|
    Bonnie Tyler|Rod Stewart|Barry Manilow|
    Kenny Rogers|Dolly Parton|Shania Twain|
    The Beach Boys|Billy Joel|James Taylor
  `],

  ["K-Pop", "INT", `
    BTS|BLACKPINK|TWICE|EXO|Stray Kids|
    SEVENTEEN|Red Velvet|Girls' Generation|
    BIGBANG|2NE1|ITZY|NewJeans|
    aespa|SHINee|Super Junior
  `]
];

const normalize = value =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const songKey = (title, artist) =>
  `${normalize(title)}|${normalize(artist)}`;

const readJson = file =>
  JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));

function writeJson(file, data) {
  const temporary = `${file}.tmp`;

  fs.writeFileSync(
    temporary,
    JSON.stringify(data, null, 2),
    "utf8"
  );

  fs.renameSync(temporary, file);
}

const original = readJson(libraryPath);

if (!Array.isArray(original)) {
  throw new Error("Formato inesperado de library.json.");
}

const library = [];
const keys = new Set();
const ids = new Set();

for (const song of original) {
  if (!song.id || !song.title || !song.artist) continue;

  const key = songKey(song.title, song.artist);

  if (keys.has(key) || ids.has(song.id)) continue;

  keys.add(key);
  ids.add(song.id);
  library.push(song);
}

const progress = fs.existsSync(progressPath)
  ? readJson(progressPath)
  : {};

const artistList = [];
const knownArtists = new Set();

for (const [genre, market, names] of groups) {
  for (const rawName of names.split("|")) {
    const name = rawName.trim();
    const key = normalize(name);

    if (!name || knownArtists.has(key)) continue;

    knownArtists.add(key);
    artistList.push({ name, genre, market, key });
  }
}

const artistCounts = new Map();

for (const song of library) {
  const key = normalize(song.artist);
  artistCounts.set(key, (artistCounts.get(key) || 0) + 1);
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let lastRequest = 0;
let stopping = false;
let requestCount = 0;

process.on("SIGINT", () => {
  stopping = true;
  console.log("\nPausa solicitada. Salvando progresso...");
});

function save() {
  writeJson(libraryPath, library);
  writeJson(progressPath, progress);
}

async function api(endpoint, params) {
  const url = new URL(
    `https://musicbrainz.org/ws/2/${endpoint}`
  );

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  url.searchParams.set("fmt", "json");

  for (let attempt = 0; attempt < 4; attempt++) {
    if (stopping) throw new Error("Importacao pausada.");

    const wait = Math.max(
      0,
      1600 - (Date.now() - lastRequest)
    );

    await sleep(wait);

    lastRequest = Date.now();
    requestCount++;

    try {
      const response = await fetch(url, {
        headers: {
          Accept: "application/json",
          "User-Agent": `KANTOU/1.0 (${contact})`
        },
        signal: AbortSignal.timeout(20000)
      });

      if (response.ok) return await response.json();

      if (![429, 500, 502, 503, 504].includes(response.status)) {
        throw new Error(`HTTP ${response.status}`);
      }

      const retry = Number(response.headers.get("retry-after"));

      await sleep(
        Math.max(
          5000 * (attempt + 1),
          Number.isFinite(retry) ? retry * 1000 : 0
        )
      );
    } catch (error) {
      if (attempt === 3) throw error;
      await sleep(5000 * (attempt + 1));
    }
  }

  throw new Error("MusicBrainz temporariamente indisponivel.");
}

async function resolveArtist(artist) {
  const existing = library.find(song =>
    normalize(song.artist) === artist.key &&
    /^[0-9a-f-]{36}$/i.test(song.artistId || "")
  );

  if (existing) return existing.artistId;

  const escaped = artist.name.replace(/["\\]/g, "\\$&");

  const data = await api("artist", {
    query: `artist:"${escaped}"`,
    limit: 25
  });

  const matches = (data.artists || []).filter(item =>
    normalize(item.name) === artist.key
  );

  if (artist.market === "BR") {
    const brazil = matches.filter(item =>
      item.country === "BR" ||
      item.area?.name === "Brazil" ||
      item["begin-area"]?.name === "Brazil"
    );

    if (brazil.length === 1) return brazil[0].id;
    if (brazil.length > 1) return null;

    if (matches.length === 1 && !matches[0].country) {
      return matches[0].id;
    }

    return null;
  }

  if (matches.length === 1) return matches[0].id;

  return null;
}

function validRecording(recording, artistId) {
  if (!recording.id || !recording.title) return false;

  if (
    recording.length &&
    (recording.length < 60000 || recording.length > 900000)
  ) return false;

  if (/\b(interview|entrevista|soundcheck|medley|karaoke|karaokê|instrumental|demo|rehearsal|spoken word)\b/i.test(recording.title)) {
    return false;
  }

  if (/\b(live|ao vivo|remix|remaster|radio edit|acoustic|acústico)\b/i.test(recording.title)) {
    return false;
  }

  if (recording.video === true) return false;

  return (recording["artist-credit"] || []).some(
    credit => credit.artist?.id === artistId
  );
}

console.log("\n======================================");
console.log("KANTOU MEGA LIBRARY 20K");
console.log("======================================");
console.log(`Registros iniciais: ${library.length}`);
console.log(`Artistas selecionados: ${artistList.length}`);
console.log(`Meta: ${TARGET}`);
console.log("Importacao automatica iniciada.\n");

save();

let consecutiveErrors = 0;
let round = 0;

while (library.length < TARGET && !stopping) {
  round++;

  let processed = 0;

  for (const artist of artistList) {
    if (stopping || library.length >= TARGET) break;

    const state = progress[artist.key] ?? {
      artistId: null,
      offset: 0,
      done: false
    };

    progress[artist.key] = state;

    if (state.done) continue;

    if ((artistCounts.get(artist.key) || 0) >= MAX_PER_ARTIST) {
      state.done = true;
      continue;
    }

    try {
      if (!state.artistId) {
        state.artistId = await resolveArtist(artist);

        if (!state.artistId) {
          state.done = true;
          state.reason = "Artista nao identificado com seguranca";
          save();
          continue;
        }
      }

      const data = await api("recording", {
        artist: state.artistId,
        limit: PAGE_SIZE,
        offset: state.offset,
        inc: "artist-credits"
      });

      const recordings = data.recordings || [];
      let added = 0;

      for (const recording of recordings) {
        if (library.length >= TARGET) break;

        if ((artistCounts.get(artist.key) || 0) >= MAX_PER_ARTIST) {
          break;
        }

        if (!validRecording(recording, state.artistId)) continue;

        const title = recording.title.trim();
        const key = songKey(title, artist.name);

        if (keys.has(key) || ids.has(recording.id)) continue;

        const song = {
          id: recording.id,
          title,
          artist: artist.name,
          artistId: state.artistId,
          genre: artist.genre,
          market: artist.market,
          duration: recording.length
            ? Math.round(recording.length / 1000)
            : null,
          releaseDate: recording["first-release-date"] || null,
          source: "musicbrainz",
          playbackStatus: "unverified"
        };

        library.push(song);
        keys.add(key);
        ids.add(song.id);

        artistCounts.set(
          artist.key,
          (artistCounts.get(artist.key) || 0) + 1
        );

        added++;
      }

      state.offset += recordings.length;

      const count = data["recording-count"];

      if (
        recordings.length === 0 ||
        (typeof count === "number" && state.offset >= count) ||
        (artistCounts.get(artist.key) || 0) >= MAX_PER_ARTIST
      ) {
        state.done = true;
      }

      processed++;
      consecutiveErrors = 0;

      save();

      const percent = (library.length / TARGET * 100).toFixed(1);

      console.log(
        `[${percent}%] ${library.length}/${TARGET}` +
        ` | ${artist.name} | +${added}`
      );
    } catch (error) {
      if (stopping) break;

      consecutiveErrors++;

      console.log(
        `ADIADO: ${artist.name} | ${error.message}`
      );

      save();

      if (consecutiveErrors >= 3) {
        console.log("API indisponivel. Pausando com seguranca.");
        stopping = true;
        break;
      }

      await sleep(15000);
    }
  }

  console.log(`Rodada ${round} concluida.`);

  if (!processed) break;
}

save();

const genres = {};

for (const song of library) {
  genres[song.genre] = (genres[song.genre] || 0) + 1;
}

console.log("\n===== RELATORIO FINAL =====");
console.log(`TOTAL: ${library.length}`);
console.log(`META: ${TARGET}`);
console.log(`FALTAM: ${Math.max(0, TARGET - library.length)}`);
console.log(`ARTISTAS: ${new Set(library.map(s => normalize(s.artist))).size}`);
console.log(`REQUISICOES: ${requestCount}`);
console.log(`DUPLICIDADES: ${library.length - keys.size}`);

console.table(genres);

if (library.length >= TARGET) {
  console.log("KANTOU MEGA LIBRARY 20K: META ATINGIDA!");
} else {
  console.log("META AINDA NAO ATINGIDA.");
  console.log("Progresso salvo. Nenhum registro perdido.");
  process.exitCode = 2;
}
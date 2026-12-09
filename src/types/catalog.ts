export type CatalogSong = {
  id: string;
  title: string;
  artist: string;
  duration: number | null;
  releaseDate: string | null;
  source: "musicbrainz";
  playbackStatus: "unverified";
};

export type CatalogResponse = {
  songs: CatalogSong[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
};
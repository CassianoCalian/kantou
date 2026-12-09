export type KaraokeVideo = {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: string;
};

export type VideoSearchResponse = {
  videos: KaraokeVideo[];
};
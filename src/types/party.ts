export type PartySession = {
  room_id: string;
  member_id: string;
  code: string;
  role: "host" | "guest";
};

export type PartyRoom = {
  id: string;
  name: string;
  code: string;
  status: "active" | "closed";
  fair_queue: boolean;
  auto_advance: boolean;
  countdown_seconds: number;
  voice_enabled: boolean;
  ranking_enabled: boolean;
  results_seconds: number;
  stage_device_id: string | null;
};

export type PartyMember = {
  id: string;
  display_name: string;
  role: "host" | "guest";
  active: boolean;
};

export type PartySong = {
  id: string;
  member_id: string;
  song_title: string;
  artist: string;
  video_id: string;
  position: number;
  sort_order: number | null;
  status: string;
};

export type PartyPlayback = {
  queue_id: string | null;
  stage_confirmed: boolean;
  state: string;
};
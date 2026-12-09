import type {
  PartySession,
  PartyRoom,
  PartyMember,
  PartySong,
  PartyPlayback
} from "@/types/party";

type Table<T> = {
  Row: T;
  Insert: never;
  Update: never;
  Relationships: [];
};

type RoomRow = PartyRoom & {
  host_id: string;
  max_members: number;
  fair_queue: boolean;
  created_at: string;
  closed_at: string | null;
};

type MemberRow = PartyMember & {
  room_id: string;
  user_id: string;
  joined_at: string;
  last_seen_at: string;
  blocked: boolean;
};

type QueueRow = PartySong & {
  room_id: string;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
};

type PlaybackRow = PartyPlayback & {
  room_id: string;
  position_seconds: number;
  updated_at: string;
};

type PerformanceRow = {
  id: string;
  room_id: string;
  member_id: string;
  queue_id: string;
  song_title: string;
  artist: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
};

type ScoreRow = {
  id: string;
  performance_id: string;
  pitch_score: number | null;
  rhythm_score: number | null;
  stability_score: number | null;
  final_score: number | null;
  evaluation_method: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      rooms: Table<RoomRow>;
      room_members: Table<MemberRow>;
      room_queue: Table<QueueRow>;
      room_playback: Table<PlaybackRow>;
      performances: Table<PerformanceRow>;
      scores: Table<ScoreRow>;
    };

    Views: Record<never, never>;

    Functions: {
      kantou_activate_stage: {
        Args: {
          p_room_id: string;
          p_device_id: string | null;
        };
        Returns: boolean;
      };
      kantou_stage_devices: {
        Args: { p_room_id: string };
        Returns: {
          id: string;
          device_name: string;
          created_at: string;
          selected: boolean | null;
        }[];
      };
      kantou_stage_event: {
        Args: {
          p_room_id: string;
          p_queue_id: string;
          p_state: string;
        };
        Returns: boolean;
      };
      kantou_stage_status: {
        Args: { p_room_id: string };
        Returns: {
          room_id: string;
          room_name: string;
          code: string;
          status: string;
          stage_active: boolean;
          auto_advance: boolean;
          countdown_seconds: number;
          results_seconds: number;
          server_time: string;
          playback: {
            queue_id: string | null;
            state: string;
            position_seconds: number;
            updated_at: string;
          };
          current: {
            id: string;
            video_id: string;
            title: string;
            artist: string;
            singer: string;
            started_at: string | null;
          } | null;
        };
      };

      kantou_voice_settings: {
        Args: {
          p_room_id: string;
          p_voice_enabled: boolean;
          p_ranking_enabled: boolean;
          p_results_seconds: number;
        };
        Returns: boolean;
      };
      kantou_save_voice_analysis: {
        Args: {
          p_room_id: string;
          p_performance_id: string;
          p_stability_score: number;
          p_voiced_seconds: number;
          p_sample_count: number;
        };
        Returns: boolean;
      };
      kantou_history: {
        Args: { p_room_id: string };
        Returns: {
          performance_id: string;
          song_title: string;
          artist: string | null;
          singer: string;
          member_id: string;
          started_at: string | null;
          finished_at: string | null;
          status: string;
          pitch_score: number | null;
          rhythm_score: number | null;
          stability_score: number | null;
          final_score: number | null;
          evaluation_method: string | null;
          reference_available: boolean;
        }[];
      };
      kantou_ranking: {
        Args: { p_room_id: string };
        Returns: {
          member_id: string;
          display_name: string;
          performances: number;
          average_score: number;
          best_score: number;
        }[];
      };
      kantou_create_stage_pairing: {
        Args: { p_room_id: string };
        Returns: string;
      };
      kantou_pair_stage: {
        Args: {
          p_token: string;
          p_device_name: string;
        };
        Returns: {
          room_id: string;
          device_id: string;
        };
      };
      kantou_disconnect_device: {
        Args: {
          p_room_id: string;
          p_device_id: string;
        };
        Returns: boolean;
      };
      kantou_stage_snapshot: {
        Args: { p_room_id: string };
        Returns: {
          room_id: string;
          room_name: string;
          code: string;
          status: string;
          auto_advance: boolean;
          countdown_seconds: number;
          results_seconds: number;
          server_time: string;
          playback: {
            queue_id: string | null;
            state: string;
            position_seconds: number;
            updated_at: string;
          };
          current: {
            id: string;
            video_id: string;
            title: string;
            artist: string;
            singer: string;
            started_at: string;
          } | null;
        };
      };
      kantou_create_room: {
        Args: {
          p_name: string;
          p_display_name: string;
        };
        Returns: PartySession;
      };

      kantou_join_room: {
        Args: {
          p_code: string;
          p_display_name: string;
        };
        Returns: PartySession;
      };

      kantou_is_member: {
        Args: {
          target_room: string;
        };
        Returns: boolean;
      };

      kantou_add_song: {
        Args: {
          p_room_id: string;
          p_title: string;
          p_artist: string;
          p_video_id: string;
        };
        Returns: string;
      };

      kantou_remove_song: {
        Args: {
          p_room_id: string;
          p_queue_id: string;
        };
        Returns: boolean;
      };

      kantou_next_song: {
        Args: {
          p_room_id: string;
          p_expected_queue_id: string | null;
          p_skipped?: boolean;
        };
        Returns: {
          state: "idle" | "playing";
          queue_id?: string;
          video_id?: string;
          title?: string;
          member_id?: string;
        };
      };

      kantou_settings: {
        Args: {
          p_room_id: string;
          p_fair_queue: boolean;
          p_auto_advance: boolean;
          p_countdown_seconds: number;
        };
        Returns: boolean;
      };

      kantou_move_song: {
        Args: {
          p_room_id: string;
          p_queue_id: string;
          p_direction: number;
        };
        Returns: boolean;
      };

      kantou_kick_member: {
        Args: {
          p_room_id: string;
          p_member_id: string;
        };
        Returns: boolean;
      };

      kantou_leave_room: {
        Args: {
          p_room_id: string;
        };
        Returns: boolean;
      };

      kantou_close_room: {
        Args: {
          p_room_id: string;
        };
        Returns: boolean;
      };
    };

    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
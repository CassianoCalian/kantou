import { VoiceAnalysis, type VoiceResult } from "./analysis";
import type { MicrophoneReading } from "./microphone";

class VoiceSession {
  private analysis = new VoiceAnalysis();
  private queueId: string | null = null;
  private playing = false;
  private enabled = false;

  configure(enabled: boolean) {
    this.enabled = enabled;

    if (!enabled) this.reset();
  }

  playback(queueId: string, playing: boolean) {
    if (!this.enabled) return;

    if (!playing && this.queueId !== queueId) return;

    if (this.queueId !== queueId) {
      this.analysis.reset();
      this.queueId = queueId;
    }

    this.playing = playing;
  }

  add(reading: MicrophoneReading) {
    if (!this.enabled || !this.playing || reading.clipping) {
      return;
    }

    this.analysis.add(
      reading.pitch,
      performance.now() / 1000
    );
  }

  finish(queueId: string): VoiceResult | null {
    if (!this.enabled || this.queueId !== queueId) {
      return null;
    }

    this.playing = false;

    const result = this.analysis.finish();

    return result.stability !== null ? result : null;
  }

  reset(queueId?: string) {
    if (queueId && this.queueId !== queueId) return;
    this.analysis.reset();
    this.queueId = null;
    this.playing = false;
  }
}

export const voiceSession = new VoiceSession();
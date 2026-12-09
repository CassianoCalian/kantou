import type { PitchFrame } from "./pitch";

export type VoiceSample = {
  time: number;
  frequency: number;
  confidence: number;
  midi: number;
};

export type VoiceResult = {
  stability: number | null;
  voicedSeconds: number;
  sampleCount: number;
  sustainedSamples: number;
  averageConfidence: number | null;
  method: "local_vocal_stability_v1";
};

export class VoiceAnalysis {
  private samples: VoiceSample[] = [];

  reset() {
    this.samples = [];
  }

  add(frame: PitchFrame | null, time: number) {
    if (
      !frame ||
      frame.confidence < 0.85 ||
      !Number.isFinite(time) ||
      this.samples.length >= 100000
    ) return;

    this.samples.push({
      time,
      frequency: frame.frequency,
      confidence: frame.confidence,
      midi: frame.midi
    });
  }

  finish(): VoiceResult {
    let voicedSeconds = 0;
    let stable = 0;
    let sustained = 0;

    for (let i = 1; i < this.samples.length; i++) {
      const previous = this.samples[i - 1];
      const current = this.samples[i];

      const interval = current.time - previous.time;

      if (interval <= 0 || interval > 0.25) continue;

      voicedSeconds += interval;

      const cents = Math.abs(
        current.midi - previous.midi
      ) * 100;

      // Exclude large note transitions.
      if (cents > 100) continue;

      sustained++;
      stable += Math.max(0, 1 - cents / 100);
    }

    const sampleCount = this.samples.length;

    const averageConfidence = sampleCount
      ? this.samples.reduce(
          (sum, sample) => sum + sample.confidence, 0
        ) / sampleCount
      : null;

    const stability =
      voicedSeconds >= 3 && sustained >= 20
        ? Math.round(100 * stable / sustained)
        : null;

    return {
      stability,
      voicedSeconds: Math.round(voicedSeconds * 100) / 100,
      sampleCount,
      sustainedSamples: sustained,
      averageConfidence,
      method: "local_vocal_stability_v1"
    };
  }
}
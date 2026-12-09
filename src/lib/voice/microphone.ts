import {
  detectPitch,
  measureLevel,
  type PitchFrame
} from "./pitch";

export type MicrophoneReading = {
  db: number;
  peak: number;
  pitch: PitchFrame | null;
  clipping: boolean;
};

export class MicrophoneEngine {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timer: number | null = null;
  private generation = 0;

  static supported() {
    return (
      typeof window !== "undefined" &&
      window.isSecureContext &&
      Boolean(navigator.mediaDevices?.getUserMedia)
    );
  }

  static async devices() {
    if (!MicrophoneEngine.supported()) return [];

    const devices =
      await navigator.mediaDevices.enumerateDevices();

    return devices.filter(
      device => device.kind === "audioinput"
    );
  }

  async start(
    deviceId: string | undefined,
    onReading: (reading: MicrophoneReading) => void,
    minimumDb = -55
  ) {
    await this.stop();

    const generation = ++this.generation;

    if (!MicrophoneEngine.supported()) {
      throw new Error(
        "Microfone exige HTTPS ou localhost."
      );
    }

    const context = new AudioContext();

    this.context = context;

    try {
      await context.resume();

      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: {
            ...(deviceId
              ? { deviceId: { exact: deviceId } }
              : {}),
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            channelCount: 1
          },
          video: false
        });

      if (generation !== this.generation) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }

      this.stream = stream;

      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;

      const source = context.createMediaStreamSource(stream);

      source.connect(analyser);

      // No connection to audio output.
      // Prevents microphone feedback.
      this.source = source;
      this.analyser = analyser;

      const buffer = new Float32Array(analyser.fftSize);

      this.timer = window.setInterval(() => {
        if (generation !== this.generation) return;

        analyser.getFloatTimeDomainData(buffer);

        const level = measureLevel(buffer);

        onReading({
          db: level.db,
          peak: level.peak,
          clipping: level.peak >= 0.98,
          pitch: detectPitch(
            buffer,
            context.sampleRate,
            minimumDb
          )
        });
      }, 100);
    } catch (error) {
      if (generation === this.generation) {
        await this.stop();
      }

      throw error;
    }
  }

  async stop() {
    this.generation++;

    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }

    this.source?.disconnect();
    this.analyser?.disconnect();

    this.stream?.getTracks().forEach(
      track => track.stop()
    );

    const context = this.context;

    this.source = null;
    this.analyser = null;
    this.stream = null;
    this.context = null;

    if (context && context.state !== "closed") {
      await context.close().catch(() => undefined);
    }
  }
}
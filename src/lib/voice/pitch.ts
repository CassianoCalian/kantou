export type PitchFrame = {
  frequency: number;
  confidence: number;
  rms: number;
  db: number;
  midi: number;
  note: string;
};

const notes = [
  "C", "C#", "D", "D#", "E", "F",
  "F#", "G", "G#", "A", "A#", "B"
];

export function frequencyToMidi(frequency: number) {
  return 69 + 12 * Math.log2(frequency / 440);
}

export function frequencyToNote(frequency: number) {
  const midi = Math.round(frequencyToMidi(frequency));
  const octave = Math.floor(midi / 12) - 1;
  return notes[((midi % 12) + 12) % 12] + octave;
}

export function measureLevel(samples: Float32Array) {
  let sum = 0;
  let peak = 0;

  for (const sample of samples) {
    sum += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }

  const rms = Math.sqrt(sum / Math.max(1, samples.length));

  return {
    rms,
    peak,
    db: 20 * Math.log10(Math.max(rms, 0.000001))
  };
}

export function detectPitch(
  samples: Float32Array,
  sampleRate: number,
  minimumDb = -55
): PitchFrame | null {
  const level = measureLevel(samples);

  if (level.db < minimumDb || samples.length < 512) {
    return null;
  }

  const minLag = Math.max(2, Math.floor(sampleRate / 1000));
  const maxLag = Math.min(
    Math.floor(sampleRate / 65),
    Math.floor(samples.length / 2) - 1
  );

  if (maxLag <= minLag) return null;

  const windowSize = samples.length - maxLag;
  const difference = new Float64Array(maxLag + 1);
  const normalized = new Float64Array(maxLag + 1);

  normalized[0] = 1;

  let runningSum = 0;

  for (let lag = 1; lag <= maxLag; lag++) {
    let sum = 0;

    for (let i = 0; i < windowSize; i++) {
      const delta = samples[i] - samples[i + lag];
      sum += delta * delta;
    }

    difference[lag] = sum;
    runningSum += sum;

    normalized[lag] = runningSum > 0
      ? sum * lag / runningSum
      : 1;
  }

  let candidate = -1;

  for (let lag = minLag; lag < maxLag; lag++) {
    if (normalized[lag] < 0.15) {
      while (
        lag + 1 <= maxLag &&
        normalized[lag + 1] < normalized[lag]
      ) {
        lag++;
      }

      candidate = lag;
      break;
    }
  }

  if (candidate < 0) return null;

  let refined = candidate;

  if (candidate > 0 && candidate < maxLag) {
    const left = normalized[candidate - 1];
    const middle = normalized[candidate];
    const right = normalized[candidate + 1];

    const denominator = 2 * (2 * middle - right - left);

    if (Math.abs(denominator) > 0.000001) {
      refined += (right - left) / denominator;
    }
  }

  const frequency = sampleRate / refined;
  const confidence = 1 - normalized[candidate];

  if (
    !Number.isFinite(frequency) ||
    frequency < 65 ||
    frequency > 1000 ||
    confidence < 0.85
  ) {
    return null;
  }

  return {
    frequency,
    confidence,
    rms: level.rms,
    db: level.db,
    midi: frequencyToMidi(frequency),
    note: frequencyToNote(frequency)
  };
}
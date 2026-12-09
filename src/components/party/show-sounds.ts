"use client";

let context: AudioContext | null = null;

export async function unlockShowAudio() {
  try {
    context ??= new AudioContext();

    if (context.state === "suspended") {
      await context.resume();
    }

    return context.state === "running";
  } catch {
    return false;
  }
}

function percussion(
  time: number,
  duration: number,
  frequency: number,
  volume: number,
  highpass = false
) {
  if (!context || context.state !== "running") return;

  const ctx = context;
  const length = Math.ceil(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = highpass ? "highpass" : "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = .8;

  const gain = ctx.createGain();

  gain.gain.setValueAtTime(.001, time);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(.002, volume), time + .004
  );
  gain.gain.exponentialRampToValueAtTime(
    .001, time + duration
  );

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(time);
  source.stop(time + duration);

  return source;
}

export function drumRoll() {
  if (!context || context.state !== "running") {
    return () => {};
  }

  const start = context.currentTime + .03;
  const sources: AudioBufferSourceNode[] = [];

  for (let i = 0; i < 27; i++) {
    const source = percussion(
      start + i * .105,
      .085,
      1300,
      .035 + i * .0025
    );

    if (source) sources.push(source);
  }

  return () => {
    sources.forEach(source => {
      try { source.stop(); } catch {}
    });
  };
}

export function revealSound() {
  if (!context || context.state !== "running") return;

  const start = context.currentTime + .02;

  percussion(start, .18, 350, .16);
  percussion(start, .23, 6500, .13, true);
  percussion(start + .12, .16, 5200, .10, true);
  percussion(start + .25, .35, 7500, .12, true);
}
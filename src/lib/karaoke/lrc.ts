export type LyricLine = {
  time: number;
  text: string;
};

export function parseLrc(source: string): LyricLine[] {
  const result: LyricLine[] = [];

  const offsetMatch = source.match(
    /\[offset:([+-]?\d+)\]/i
  );

  const offset = offsetMatch
    ? Number(offsetMatch[1]) / 1000
    : 0;

  for (const line of source.split(/\r?\n/)) {
    const timestamps = [
      ...line.matchAll(
        /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g
      )
    ];

    if (!timestamps.length) continue;

    const text = line
      .replace(/\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/g, "")
      .replace(/<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g, "")
      .trim();

    for (const timestamp of timestamps) {
      const minutes = Number(timestamp[1]);
      const seconds = Number(timestamp[2]);
      const fraction = timestamp[3]
        ? Number("0." + timestamp[3])
        : 0;

      if (seconds >= 60) continue;

      result.push({
        time: Math.max(
          0,
          minutes * 60 + seconds + fraction + offset
        ),
        text
      });
    }
  }

  return result.sort((a, b) => a.time - b.time);
}

export function activeLyric(
  lines: LyricLine[],
  time: number
): number {
  let low = 0;
  let high = lines.length - 1;
  let result = -1;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);

    if (lines[middle].time <= time) {
      result = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return result;
}

export function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds)
    ? Math.max(0, Math.floor(seconds))
    : 0;

  return `${Math.floor(safe / 60)}:${String(
    safe % 60
  ).padStart(2, "0")}`;
}
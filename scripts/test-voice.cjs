const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const Module = require("node:module");

function loadTS(relativePath) {
  const filename = path.resolve(relativePath);

  const source = fs.readFileSync(filename, "utf8");

  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022
    }
  }).outputText;

  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod._compile(compiled, filename);

  return mod.exports;
}

const {
  detectPitch,
  frequencyToNote,
  measureLevel
} = loadTS("src/lib/voice/pitch.ts");

const { VoiceAnalysis } =
  loadTS("src/lib/voice/analysis.ts");

function tone(frequency, rate, amplitude = 0.4) {
  return Float32Array.from(
    { length: 2048 },
    (_, i) =>
      amplitude * Math.sin(2 * Math.PI * frequency * i / rate)
  );
}

let passed = 0;

for (const rate of [44100, 48000]) {
  for (const hz of [82.41, 110, 220, 261.63, 440, 880]) {
    const result = detectPitch(tone(hz, rate), rate);

    assert.ok(result, `Pitch missing: ${hz}`);

    const error = Math.abs(
      1200 * Math.log2(result.frequency / hz)
    );

    assert.ok(error < 25, `Pitch error: ${hz}`);

    console.log(
      `PASS ${rate}Hz / ${hz}Hz -> ` +
      `${result.frequency.toFixed(2)}Hz ` +
      `(${result.note})`
    );

    passed++;
  }
}

assert.equal(
  detectPitch(new Float32Array(2048), 48000),
  null
);
passed++;

assert.equal(
  detectPitch(tone(220, 48000, 0.00001), 48000),
  null
);
passed++;

assert.equal(frequencyToNote(440), "A4");
passed++;

assert.ok(
  Math.abs(
    measureLevel(tone(440, 48000)).rms -
    0.4 / Math.sqrt(2)
  ) < 0.02
);
passed++;

const analysis = new VoiceAnalysis();

assert.equal(analysis.finish().stability, null);
passed++;

const frame = detectPitch(tone(220, 48000), 48000);

for (let i = 0; i < 50; i++) {
  analysis.add(frame, i / 10);
}

const result = analysis.finish();

assert.ok(result.stability >= 95);
assert.ok(result.voicedSeconds >= 3);
assert.equal(result.sampleCount, 50);

passed++;

analysis.reset();

assert.equal(analysis.finish().sampleCount, 0);
passed++;

console.log("\nVOICE ENGINE: " + passed + " TESTS PASSED");
console.log(JSON.stringify(result, null, 2));
console.log("Synthetic test only. No real singer evaluated.");
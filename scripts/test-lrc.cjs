const fs = require("node:fs");
const ts = require("typescript");
const Module = require("node:module");
const assert = require("node:assert/strict");

const source = fs.readFileSync(
  "src/lib/karaoke/lrc.ts",
  "utf8"
);

const compiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022
  }
}).outputText;

const mod = new Module("lrc-test", module);
mod._compile(compiled, "lrc-test.cjs");

const {
  parseLrc,
  activeLyric,
  formatTime
} = mod.exports;

const tests = [
  () => assert.equal(parseLrc("[00:05.50] A")[0].time, 5.5),
  () => assert.equal(parseLrc("[01:02.123] A")[0].time, 62.123),
  () => assert.equal(parseLrc("[00:01][00:02] A").length, 2),
  () => assert.equal(parseLrc("[offset:500]\n[00:01] A")[0].time, 1.5),
  () => assert.equal(parseLrc("sem tempo").length, 0),
  () => assert.equal(parseLrc("[00:99] A").length, 0),
  () => assert.equal(parseLrc("[00:05] B\n[00:01] A")[0].text, "A"),
  () => assert.equal(activeLyric(parseLrc("[00:05] A"), 0), -1),
  () => assert.equal(activeLyric(parseLrc("[00:05] A"), 5), 0),
  () => assert.equal(activeLyric(parseLrc("[00:05] A\n[00:10] B"), 11), 1),
  () => assert.equal(formatTime(125), "2:05"),
  () => assert.equal(formatTime(NaN), "0:00")
];

tests.forEach((test, i) => {
  test();
  console.log(`PASS LRC ${i + 1}`);
});

console.log(`LRC ENGINE: ${tests.length} TESTS PASSED`);
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";

const root = process.cwd();
const text = readFileSync(`${root}/audio/narration.txt`, "utf8");
const paragraphs = text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);

const countWords = (s) => (s.match(/\b[\w'-]+\b/g) || []).length;
const totalWords = paragraphs.reduce((sum, p) => sum + countWords(p), 0);

// Probe the real audio length.
const duration = Number(
  execFileSync("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=nw=1:nk=1",
    `${root}/audio/narration.wav`,
  ], { encoding: "utf8" }).trim()
);

// Detect silence windows in the voiceover and snap boundaries to a nearby pause.
const silenceProc = spawnSync("ffmpeg", [
  "-hide_banner", "-i", `${root}/audio/narration.wav`,
  "-af", "silencedetect=noise=-38dB:d=0.45", "-f", "null", "-",
], { encoding: "utf8" });
const silenceRaw = silenceProc.stderr ?? "";

const silences = [...silenceRaw.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)]
  .map((m) => ({ start: Number(m[1]), end: Number(m[2]), mid: (Number(m[1]) + Number(m[2])) / 2 }));

const snap = (t) => {
  let best = t;
  let bestD = Infinity;
  for (const s of silences) {
    const d = Math.abs(s.mid - t);
    if (d < bestD) { bestD = d; best = s.mid; }
  }
  return bestD <= 4 ? best : t;
};

let cursorWords = 0;
const scenes = paragraphs.map((paragraph, i) => {
  cursorWords += countWords(paragraph);
  const raw = (cursorWords / totalWords) * duration;
  return {
    index: i + 1,
    words: countWords(paragraph),
    rawStart: Number(raw.toFixed(2)),
  };
});

// Scene k begins at the snapped end of paragraph k-1.
let previousEnd = 0;
const timing = scenes.map((scene, i) => {
  const rawBoundary = i === 0 ? 0 : (scenes[i - 1].rawStart + scenes[i - 1].words / totalWords * duration * 0);
  const start = i === 0 ? 0 : previousEnd;
  const nextRaw = scene.rawStart;
  const end = i === scenes.length - 1 ? duration : snap(nextRaw);
  previousEnd = end;
  return {
    index: scene.index,
    start: Number(start.toFixed(2)),
    end: Number(end.toFixed(2)),
    duration: Number((end - start).toFixed(2)),
    words: scene.words,
    text: scene.text ?? "",
  };
});

writeFileSync(`${root}/scripts/timing.json`, JSON.stringify({ duration, scenes: timing.map(({ text, ...rest }) => rest) }, null, 2));
console.log(JSON.stringify({ totalWords, duration, scenes: timing.map((s) => `${s.index}: ${s.start}-${s.end} (${s.duration}s, ${s.words}w)`) }, null, 2));

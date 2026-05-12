import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { deck } from "../data/deck.js";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const audioDir = path.join(root, "assets", "audio", "pages");
const dataDir = path.join(root, "data");
const apiKey = process.env.DASHSCOPE_API_KEY;
const force = process.argv.includes("--force");

fs.mkdirSync(audioDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });

const missingAudio = deck.some((slide) => {
  const file = path.join(audioDir, `page-${slide.no}.mp3`);
  return !fs.existsSync(file);
});

if (!apiKey && (force || missingAudio)) {
  throw new Error("DASHSCOPE_API_KEY is required to generate missing MiniMax speech-2.8-hd audio.");
}

const replacements = [
  ["RED", "レッド"],
  ["小紅書", "シャオホンシュー"],
  ["小红书", "シャオホンシュー"],
  ["KOL", "ケーオーエル"],
  ["KOC", "ケーオーシー"],
  ["SNS", "エスエヌエス"],
  ["0〜6ヶ月", "ゼロから六ヶ月"],
  ["0～6ヶ月", "ゼロから六ヶ月"],
  ["@yuri酱在东京", "ユーリ、東京在住"],
  ["@fifionaliuu", "フィフィオナリュウ"],
  ["@nana桑", "ナナさん"],
  ["@i am_jerry", "アイ・アム・ジェリー"],
  ["@蜜桃茶茶", "ミータオチャチャ"],
  ["@reirei", "レイレイ"],
  ["@emma", "エマ"],
  ["@Loucie", "ルーシー"],
  ["@杨杨得意", "ヤンヤンデイー"],
  ["@小梨", "シャオリー"],
  ["@东京小可爱", "東京シャオクーアイ"],
  ["@ASAHI", "アサヒ"],
  ["@名村儿妇女主任", "ミンツンアル婦女主任"],
  ["@家有墩宝", "ジャーヨウドゥンバオ"],
  ["@一只小柚奈", "イージーシャオヨウナ"],
];

function toTtsText(slide) {
  let text = [
    slide.title,
    slide.lead,
    slide.voice,
    ...(slide.takeaways ?? []),
  ]
    .join("。")
    .replace(/\s+/g, " ")
    .trim();

  for (const [from, to] of replacements) {
    text = text.split(from).join(to);
  }
  return text;
}

function duration(file) {
  const out = execFileSync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    file,
  ], { encoding: "utf8" }).trim();
  return Number(out);
}

async function synthesize(slide) {
  const page = `page-${slide.no}`;
  const file = path.join(audioDir, `${page}.mp3`);
  if (!force && fs.existsSync(file)) {
    return {
      id: slide.id,
      page: slide.no,
      title: slide.title,
      audio: path.relative(root, file),
      duration: duration(file),
      reused: true,
    };
  }

  const ttsText = toTtsText(slide);
  const response = await fetch(
    "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "MiniMax/speech-2.8-hd",
        input: {
          text: ttsText,
          voice_setting: {
            voice_id: "Japanese_IntellectualSenior",
            speed: 0.96,
            vol: 1,
            pitch: 0,
            emotion: "calm",
          },
          audio_setting: {
            sample_rate: 32000,
            bitrate: 128000,
            format: "mp3",
            channel: 1,
          },
          subtitle_enable: false,
          output_format: "hex",
          aigc_watermark: false,
        },
      }),
    },
  );

  const json = await response.json().catch(async () => ({ raw: await response.text() }));
  const status = json?.output?.base_resp?.status_code;
  if (!response.ok || status !== 0) {
    throw new Error(`MiniMax TTS failed for ${page}: ${JSON.stringify(json).slice(0, 1200)}`);
  }

  const hex = json?.output?.data?.audio;
  if (!hex) {
    throw new Error(`MiniMax TTS returned no audio for ${page}.`);
  }

  fs.writeFileSync(file, Buffer.from(hex, "hex"));
  return {
    id: slide.id,
    page: slide.no,
    title: slide.title,
    model: "MiniMax/speech-2.8-hd",
    voice_id: "Japanese_IntellectualSenior",
    speed: 0.96,
    audio: path.relative(root, file),
    duration: duration(file),
    usage_characters: json?.output?.extra_info?.usage_characters ?? json?.usage?.characters,
    request_id: json?.request_id,
  };
}

const pages = [];
for (const slide of deck) {
  pages.push(await synthesize(slide));
}

const totalDuration = pages.reduce((sum, page) => sum + page.duration, 0);
const manifest = {
  generated_at: new Date().toISOString(),
  model: "MiniMax/speech-2.8-hd",
  voice_id: "Japanese_IntellectualSenior",
  speed: 0.96,
  total_duration: Number(totalDuration.toFixed(3)),
  pages: pages.map((page) => ({
    ...page,
    duration: Number(page.duration.toFixed(3)),
  })),
};

fs.writeFileSync(path.join(dataDir, "audio-manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
fs.writeFileSync(
  path.join(dataDir, "tts-script-ja.txt"),
  deck.map((slide) => `# ${slide.no} ${slide.title}\n${toTtsText(slide)}`).join("\n\n"),
  "utf8",
);

console.log(JSON.stringify({
  model: manifest.model,
  voice_id: manifest.voice_id,
  page_count: manifest.pages.length,
  total_duration: manifest.total_duration,
}, null, 2));

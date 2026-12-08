// Build the 1830m (Tokyo Dome, 2012-08-24/25/26) quiz pool.
// Input: the 48pedia setlist (parsed to /tmp/raw_setlist_lines.txt), Tool48 catalog (reference only).
import fs from "fs";
const { recordings } = await import("/workspace/akb-quiz-research/catalog.mjs");

const NON = /(?:off\s*vocal|カラオケ|karaoke|instrumental|^overture|tv\s*size|tvサイズ)/i;
const VARIANT = /(?:20\d\d|ver\.?|mix|remix|ソロ|solo)/i;

function norm(v) {
  return String(v)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[^\p{L}\p{N}ー]/gu, "");
}
function base(t) {
  let s = String(t).normalize("NFC");
  let p;
  do {
    p = s;
    s = s
      .replace(/\s*[~～][^~～]*[~～]\s*$/u, "")
      .replace(/\s*(?:<[^>]+>|（[^）]*）|\([^)]*\))\s*$/u, "")
      .trim();
  } while (s !== p);
  return s;
}

// Canonical setlist titles (union of 3 days), with spelling variants seen on 48pedia.
const canonical = {
  "僕たちは今話し合うべきなんだ": [],
  "制服レジスタンス": ["制服レジンスタンス"],
  "ファースト・ラビット": ["ファーストラビット"],
  "青空よ寂しくないか?": ["青空よ 寂しくないか?"],
  "スキャンダラスに行こう!": ["スキャンダラスで行こう!", "スキャンダラスに行こう"],
  "キャンディー": ["キャンディ"],
  "Only today": ["Only TODAY"],
  "いつか見た海の底": ["いつかみた海の底"],
  "ヴァージニティー": ["ヴァージニティ", "バージニティー"],
  "君のことが好きだから": ["君の事が好きだから"],
  "直角のSunshine": ["直角Sunshine"],
  "投げキッスで撃ち落とせ!": ["投げキッスで撃ち落せ!"],
};
const setlistLines = fs.readFileSync("/tmp/setlist_1830m.txt", "utf8").split("\n").filter(Boolean);

// Setlist songs not in the catalog but available on Apple (JP) — verified by hand.
const extraApple = {
  "PARTYが始まるよ": { apple: "1536106197", year: 2007 },
  "毒リンゴを食べさせて": { apple: "1536106199", year: 2007 },
  "青空のそばにいて": { apple: "1536106236", year: 2007 },
  "泣きながら微笑んで": { apple: "1536107412", year: 2007 },
  "投げキッスで撃ち落とせ!": { apple: "1536106813", year: 2007 },
  "雨の動物園": { apple: "1536107093", year: 2007 },
  "誰かのために": { apple: "1536106820", year: 2007 },
  "渚のCHERRY": { apple: "1536106521", year: 2007 },
  "希望について": { apple: "545869429", year: 2012, artist: "No Name (AKB0048)" },
  "ナギイチ": { apple: "518186444", year: 2012, artist: "NMB48" },
  "キスだって左利き": { apple: "558749912", year: 2012, artist: "SKE48" },
  "ヴァージニティー": { apple: "544218064", year: 2012, artist: "NMB48" },
  "パレオはエメラルド": { apple: "449845296", year: 2011, artist: "SKE48" },
  "君は僕だ": { apple: "533349710", year: 2012, artist: "前田敦子" },
  "Blue rose": { apple: "1536107091", year: 2007 },
  "Baby! Baby! Baby!": { apple: "1059279262", year: 2008 },
  "ガラスのI LOVE YOU": { apple: "1536106522", year: 2007 },
  "チャイムはLOVE SONG": { apple: "337227422", year: 2009, artist: "SKE48" },
  "手をつなぎながら": { apple: "1588022205", year: 2009, artist: "SKE48" },
};

function scoreCandidate(r, keys, canonKey) {
  if (NON.test(r.title)) return -1;
  const bases = [norm(base(r.title)), ...(r.aliases || []).map((a) => norm(base(a)))];
  if (!bases.some((b) => keys.includes(b))) return -1; // reject e.g. 桜の花びらたち for 桜の花びら, 2008/2025 versions
  const cands = [r.title, base(r.title), ...(r.aliases || []), ...(r.aliases || []).map(base)];
  const exactTitle = keys.includes(norm(r.title));
  const hit = cands.some((c) => keys.includes(norm(c)));
  if (!hit) return -1;
  let s = 0;
  if (exactTitle) s += 4;
  if (r.apple) s += 3;
  if (r.year) s += 1;
  if (VARIANT.test(base(r.title)) === false && /(?:ver|mix)/i.test(r.title)) s -= 1;
  if (/20\d\d/.test(r.title)) s -= 3;
  return s;
}

const out = [];
const report = [];
for (const title of setlistLines) {
  const variants = canonical[title] || [];
  const keys = [title, ...variants].map(norm);
  const cands = recordings
    .map((r) => ({ r, s: scoreCandidate(r, keys, norm(title)) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => b.s - a.s);
  const best = cands[0]?.r;
  const aliases = new Set(variants);
  for (const { r } of cands) for (const a of r.aliases || []) aliases.add(a);
  const apples = [];
  for (const { r } of cands) if (r.apple && !apples.includes(String(r.apple))) apples.push(String(r.apple));
  if (extraApple[title] && !apples.includes(extraApple[title].apple)) apples.unshift(extraApple[title].apple);
  const videos = [];
  for (const { r } of cands) {
    const v = r.audioVideo || r.video;
    if (v && !videos.includes(v)) videos.push(v);
  }
  const years = cands.map((c) => c.r.year).filter(Boolean);
  const year = years.length ? Math.min(...years) : extraApple[title]?.year || null;
  const rel = cands.find((c) => c.r.release)?.r.release || "";
  out.push({
    title,
    variants,
    inCatalog: Boolean(best),
    catalogIds: cands.map((c) => c.r.id),
    apple: apples[0] || "",
    apples: apples.slice(0, 6),
    year,
    video: videos[0] || "",
    release: rel,
    artist: extraApple[title]?.artist || "",
    aliases: [...aliases].filter((a) => a !== title && !NON.test(a)),
  });
  report.push(`${title} -> ${best ? best.title : "(not in catalog)"} apple=${apples[0] || "-"}`);
}
fs.writeFileSync("/tmp/1830m_candidates.json", JSON.stringify(out, null, 2));
console.log(report.join("\n"));
console.log("setlist", out.length, "no apple", out.filter((o) => !o.apple).map((o) => o.title));

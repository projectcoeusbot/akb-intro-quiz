import fs from "fs";
const cands = JSON.parse(fs.readFileSync("/tmp/1830m_verified.json", "utf8"));
const daysRaw = JSON.parse(fs.readFileSync("/tmp/1830m_days.json", "utf8")).days;
const canon = {
  "僕たちは 今 話し合うべきなんだ": "僕たちは今話し合うべきなんだ",
  "青空よ 寂しくないか?": "青空よ寂しくないか?",
  "スキャンダラスで行こう!": "スキャンダラスに行こう!",
  "Only TODAY": "Only today",
  "制服レジンスタンス": "制服レジスタンス",
  "ファーストラビット": "ファースト・ラビット",
  "いつかみた海の底": "いつか見た海の底",
  "キャンディ": "キャンディー",
  "ヴァージニティ": "ヴァージニティー",
  "君の事が好きだから": "君のことが好きだから",
};
const dayOf = {};
for (const [d, list] of Object.entries(daysRaw)) {
  const n = d.replace("8月", "").replace("日", "");
  for (const t of list) {
    const c = canon[t] || t;
    (dayOf[c] ||= []);
    if (!dayOf[c].includes(Number(n))) dayOf[c].push(Number(n));
  }
}
const slug = (i) => "m" + String(i + 1).padStart(3, "0");
const cleanAliases = (c) => {
  const out = [];
  for (const a of [...(c.variants || []), ...(c.aliases || [])]) {
    if (!a || a === c.title) continue;
    if (/off\s*vocal|カラオケ|karaoke|instrumental/i.test(a)) continue;
    if (!out.includes(a)) out.push(a);
  }
  return out;
};
const setlist = {
  concert: "AKB48 in TOKYO DOME ～1830mの夢～",
  venue: "東京ドーム",
  dates: ["2012-08-24", "2012-08-25", "2012-08-26"],
  source: "https://48pedia.org/AKB48_in_TOKYO_DOME_%EF%BD%9E1830m%E3%81%AE%E5%A4%A2%EF%BD%9E",
  note: "Union of the three days' setlists, excluding overture. 48pedia spelling variants normalized to one canonical title.",
  songs: cands.map((c, i) => ({
    id: slug(i),
    title: c.title,
    days: dayOf[c.title] || [],
    aliases: cleanAliases(c),
    inCatalog: c.inCatalog,
    preview: c.verifiedApples.length > 0,
    ...(c.verifiedApples.length ? {} : { excludedReason: "No Apple Music (JP) preview found" }),
  })),
};
const pool = cands
  .filter((c) => c.verifiedApples.length)
  .map((c, i) => ({
    id: setlist.songs.find((s) => s.title === c.title).id,
    title: c.title,
    year: c.year || null,
    apple: c.verifiedApples[0],
    apples: c.verifiedApples,
    video: c.video || "",
    release: c.release || "",
    artist: c.itunesArtist || "",
    days: dayOf[c.title] || [],
    aliases: cleanAliases(c),
  }));
fs.writeFileSync("src/data/setlist-1830m.json", JSON.stringify(setlist, null, 2));
fs.writeFileSync("src/data/songs.json", JSON.stringify(pool));
console.log("setlist", setlist.songs.length, "pool", pool.length);
console.log("no days", setlist.songs.filter((s) => !s.days.length).map((s) => s.title));
console.log("excluded", setlist.songs.filter((s) => !s.preview).map((s) => s.title));

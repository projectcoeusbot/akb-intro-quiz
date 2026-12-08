import fs from "fs";
const cands = JSON.parse(fs.readFileSync("/tmp/1830m_candidates.json", "utf8"));
const ids = [...new Set(cands.flatMap((c) => c.apples))];
const meta = new Map();
for (let i = 0; i < ids.length; i += 40) {
  const d = await (await fetch("https://itunes.apple.com/lookup?id=" + ids.slice(i, i + 40).join(",") + "&country=jp")).json();
  for (const r of d.results || []) meta.set(String(r.trackId), r);
  await new Promise((r) => setTimeout(r, 250));
}
const NONV = /off\s*vocal|カラオケ|instrumental|karaoke/i;
for (const c of cands) {
  c.verifiedApples = c.apples.filter((id) => {
    const m = meta.get(id);
    return m && m.previewUrl && !NONV.test(m.trackName);
  });
  const m = meta.get(c.verifiedApples[0]);
  c.itunesArtist = m?.artistName || "";
  c.itunesTrack = m?.trackName || "";
  c.itunesRelease = m?.releaseDate?.slice(0, 4) || "";
}
fs.writeFileSync("/tmp/1830m_verified.json", JSON.stringify(cands, null, 2));
const ok = cands.filter((c) => c.verifiedApples.length);
console.log("setlist", cands.length, "with preview", ok.length, `(${(ok.length / cands.length * 100).toFixed(1)}%)`);
console.log("missing:", cands.filter((c) => !c.verifiedApples.length).map((c) => c.title));
for (const c of ok) console.log(c.title, "|", c.year ?? "-", "| itunes:", c.itunesRelease, "|", c.itunesArtist, "|", c.itunesTrack, "|", c.verifiedApples.join(","));

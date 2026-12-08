# AKB 1830m Intro Quiz

Fan-made **intro-only** listening quiz for the songs performed at
**AKB48 in TOKYO DOME ～1830mの夢～** (東京ドーム, 2012-08-24 / 08-25 / 08-26).

- UI: Hong Kong Cantonese (`zh-HK`)
- Audio: official **Apple Music / iTunes ~30s `previewUrl`** (looked up by Apple track id)
- Modes: type-to-search or 4-choice; 5 / 10 / 15 rounds
- No outro / no three-song mix / no Tool48 branding

Not affiliated with AKB48 or DH. This site does not host full song files.

## Song pool

The pool is the **union of the three days' setlists** from
[48pedia](https://48pedia.org/AKB48_in_TOKYO_DOME_%EF%BD%9E1830m%E3%81%AE%E5%A4%A2%EF%BD%9E), excluding `overture`.
48pedia spelling variants are merged into one canonical title
(e.g. 直角Sunshine → 直角のSunshine, ファーストラビット → ファースト・ラビット, キャンディ → キャンディー,
ヴァージニティ → ヴァージニティー, いつかみた海の底 → いつか見た海の底, スキャンダラスで行こう! → スキャンダラスに行こう!).

- Unique setlist titles: **102**
- Playable (Apple JP preview verified 2026-12-08): **99** (97%)
- Allowlist: `src/data/setlist-1830m.json` (all 102 titles, days performed, aliases, preview flag)
- Playable pool: `src/data/songs.json` (99 songs with Apple ids)

Not playable (no Apple Music JP preview found, excluded from rounds):

- バッチコイK! (day 1, Team K)
- 初恋は実らない (day 3, Team 4)
- ハッピーA (day 3, Team A)

Sister-group / unit / solo performances are included under the same song title
(e.g. ナギイチ, キスだって左利き, ヴァージニティー, パレオはエメラルド from SKE48/NMB48;
希望について by NO NAME; 君は僕だ by 前田敦子) when an Apple preview exists.
Several theater songs that were missing from the reference catalog were added
from Apple's AKB48 "studio recordings" stage albums.

Rebuild data (needs the reference catalog at `/workspace/akb-quiz-research/`):

```bash
node scripts/build-1830m-pool.mjs   # match setlist → catalog / extra Apple ids
node scripts/verify-previews.mjs    # check previewUrl via iTunes lookup (JP)
node scripts/emit-data.mjs          # write src/data/setlist-1830m.json + songs.json
```

## Local

```bash
npm install
npm run dev          # Vite on :5173 (JSONP fallback to iTunes if /api missing)
```

Build:

```bash
npm run build
npm run preview
```

## Deploy (Cloudflare Workers + assets)

```bash
npm run deploy
# → https://akb-intro-quiz.vickfct.workers.dev
```

Requires `CLOUDFLARE_API_TOKEN` and account id in `wrangler.jsonc`.

## How to play

1. Pick rounds (5/10/15) and answer mode.
2. Listen to the intro preview (replay anytime).
3. Search by Japanese title, romaji, kana, or nickname — or tap a multiple-choice option.
4. Reveal shows the song's original year, which concert day(s) it was performed, + Apple Music / YouTube links. Score at the end.

## Notes

- Preview URLs are resolved at play time via Worker `/api/itunes` when Apple allows Workers egress, otherwise **browser JSONP** to `itunes.apple.com` (Apple often returns 403 to Workers).
- Some theater songs exist on Apple only as stage "studio recordings" (2007/2013 releases); the year shown is the song's original year when known.

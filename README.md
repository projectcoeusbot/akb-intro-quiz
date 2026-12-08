# AKB Intro Quiz (2006–2013)

Fan-made **intro-only** listening quiz for AKB48 songs released 2006–2013.

- UI: Hong Kong Cantonese (`zh-HK`)
- Audio: official **Apple Music / iTunes ~30s `previewUrl`** (looked up by Apple track id)
- Modes: type-to-search or 4-choice; 5 / 10 / 15 rounds
- No outro / no three-song mix / no Tool48 branding

Not affiliated with AKB48 or DH. This site does not host full song files.

## Song pool

- Source: curated from a public AKB catalog (titles, years, Apple ids, aliases), filtered to quiz-eligible vocal tracks in **2006–2013**.
- Pool size: **336** songs
- iTunes preview coverage (lookup by Apple id, JP store): **100%** at build time (2026-12-08)

## Local

```bash
npm install
npm run dev          # Vite on :5173 (JSONP fallback to iTunes if /api missing)
# optional API proxy:
npx wrangler dev     # Worker on :8787 — then point Vite proxy (already configured)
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
4. Reveal shows year + Apple Music / YouTube links. Score at the end.

## Gaps / notes

- Preview URLs can change; resolved at play time via Worker `/api/itunes` when Apple allows Workers egress, otherwise **browser JSONP** to `itunes.apple.com` (Apple often returns 403 to Workers).
- Catalog leans AKB48 main releases; unit / coupling tracks from the same era are included when they have Apple ids.
- Sister-group exclusives are not the focus; years outside 2006–2013 are excluded.

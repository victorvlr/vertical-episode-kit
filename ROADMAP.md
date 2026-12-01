# Roadmap

English stays the primary market; Portuguese stays a first-class second language. Football and other high-movement niches use the 2D renderer; horror and similar atmospheres stay 3D. Each item below is sized as a later, standalone commit so the skill can be seen evolving over time. Do not batch these into one giant change.

1. **More scene environments** — Add 3–4 procedural envs (classroom, hospital corridor, beach at night, locker room) selectable from `scenes[].env`, with a still for each.
2. **Richer character performance** — Wire more Universal Animation Library clips (sit, talk, torch, hit-react, celebrate) and allow a per-beat `action` sequence instead of one clip per scene.
3. **Multi-character shots** — Support a second on-screen character (rival, coach, scout) with a simple placement and look-at, still using only the CC0 base mesh.
4. **Beat-synced camera cuts** — Derive extra cuts and punch-ins from narration punctuation and `impacts_at_words`, while keeping a full-body master as the default.
5. **Real trend miner** — Replace the TikTok stub with an opt-in local pipeline (public URLs + yt-dlp + faster-whisper) that writes a briefing YAML and never scrapes by default.
6. **Thumbnail / cover generator** — A 1080×1920 still plus a 1080×1080 crop, with big title and A/B hook, written to `render/<id>-thumb.png` from the same briefing.
8. **Caption style presets** — Two or three TikTok-safe caption looks (current yellow word, boxed, karaoke fill) chosen in the briefing without breaking word timing.
9. **Score moods** — Extend `trilha.py` with `mood: suspense | sports | drama` (and optional per-impact stingers) instead of a single drone-and-rain bed.
10. **Studio preview recipe** — A documented `npm run studio` walkthrough plus a `--preview` still grid (hook, midpoint, A/B card) for faster review before a full render.
11. **Briefing linter** — A `./bin/lint-briefing` command that checks word-count vs. 70–90 s, missing `at_word`s, unsafe-area collisions, and duplicate scene ids.
12. **End-card vote sticker** — Optional on-screen “last episode: A 12 × B 31” badge when the briefing includes prior vote counts, matching the Editor series format.

13. **Richer 2D sports directing** — Word-locked kick/run-up cuts, replay zooms, and a second 2D rival/GK on the pitch, still with the original kit (no real clubs).
15. **3D character lighting** — A readable key/fill on horror close-ups so faces are not under-lit.

Done in later commits (removed from this list): 2D caption wrapping; Spanish plus the multi-language registry (`es`, `es-MX`, `fr-FR`, `de-DE`, `it-IT`, `ja-JP`, `ko-KR`, `zh-CN`, `hi-IN`, `ar`, `ru-RU`, `tr-TR`, `id-ID`). Quality gates now live in `./bin/qa` (covers most of item 11).

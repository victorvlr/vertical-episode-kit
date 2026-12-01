# Vertical Episode Render Kit

A self-contained, MIT-licensed pipeline that turns a YAML or JSON story briefing into a vertical **1080×1920 @ 30 fps** 3D episode MP4 with auto-fitted `edge-tts` narration, word-locked scene cuts, lip sync, procedural score, and TikTok-safe captions and A/B end cards.


## Languages (English first, Portuguese too)

The skill is built for the **English** market first, and also works in **Brazilian Portuguese**. Pick the language in the briefing (or let the compiler detect it from the script text):

| Field | Values | Default |
|---|---|---|
| `lang` | `en` or `pt-BR` | `en` if omitted (also auto-detected from hook, narration, and caption) |
| `language` | `en`, `pt`, or `pt-BR` | accepted as an alias of `lang` |

Default voices, with automatic fallback if edge-tts returns no audio or no word timings:

* English: `en-US-GuyNeural`, then `en-US-ChristopherNeural`, then `en-US-AndrewNeural`
* Portuguese: `pt-BR-AntonioNeural`, then `pt-BR-FranciscaNeural`

UI strings (A/B card CTA, option labels, default question) live in `src/i18n.ts` and follow `lang`. Caption timing uses edge-tts `WordBoundary` events in both languages.

Examples:

```bash
./bin/render-episode examples/sample-briefing.yaml        # English
./bin/render-episode examples/sample-briefing.pt-BR.yaml  # Portuguese
```


## Style: 2D for sports, 3D for horror

Football, sports, and other high-movement niches render as **2D** cartoon animation (articulated vector characters, no Three.js). **3D** is reserved for horror and similar atmospheric stories.

Set `style` on the briefing, or leave it as `auto` (the default):

| `style` | What happens |
|---|---|
| `auto` (default) | Picks from `niche` plus keywords in the title, hook, caption, and scenes. Horror / terror / mystery / creepy → `3d`. Football / soccer / futebol / sports / action, and everything else → `2d`. |
| `2d` or `3d` | Forces that renderer. |

The 2D football look is original (teal / mustard kit, no real clubs, crests, or players). Captions, the A/B card, i18n, narration, and music are the same in both renderers.

Examples:

```bash
./bin/render-episode examples/sample-briefing.yaml         # English football → 2D (auto)
./bin/render-episode examples/sample-briefing.pt-BR.yaml   # Portuguese football → 2D (auto)
./bin/render-episode examples/sample-horror.yaml           # horror → 3D (auto)
```

## Prerequisites

- **Node.js**: `^20.19.0 || ^22.13.0 || >=24`
- **Python**: `3.10+` with `edge-tts==7.3.1` and `numpy`
- **FFmpeg**: system `ffmpeg` on `PATH`

## Installation

```bash
npm install
python3 -m venv .venv
.venv/bin/pip install edge-tts==7.3.1 numpy

```

## Fetching CC0 3D Assets

Download the two free CC0 1.0 packs from Quaternius on itch.io (see `ASSETS.md`):

* `UBC_Standard.zip` — https://quaternius.itch.io/universal-base-characters
* `UAL1_Standard.zip` — https://quaternius.itch.io/universal-animation-library

Place both ZIPs in `./downloads/` and extract them into `public/`:

```bash
./scripts/fetch-assets.sh ./downloads

```

## Quick Start

Always run the smoke check first (runs unit tests, `tsc --noEmit`, and a fast frame still if assets are installed):

```bash
npm run smoke

```

Render a sample episode (English is the default example; a Portuguese briefing is included too):

```bash
./bin/render-episode examples/sample-briefing.yaml         # English
./bin/render-episode examples/sample-briefing.pt-BR.yaml   # Portuguese (pt-BR)

```

The final video is written to `render/<id>.mp4` (never `out/`, `dist/`, or `build/`).

## Render Time & Software GL

On an 8-vCPU software-GL machine using `--gl=swangle --concurrency=6` with default `dpr=0.6667` and `qualidade="rapida"`:

* Startup overhead: ~28 s
* Render speed: ~18.5 s per 1 s of video
* Total for an ~80 s episode: **~26–30 minutes**

Always run `npm run smoke` and `./bin/stills` before committing to a full render.

## QA Stills & Black-Frame Detection

Render quick QA stills into `qa/`:

```bash
./bin/stills Episode 0.4 30 300 900

```

Verify no unintended black frames exist (only an intentional blackout flash should trigger):

```bash
ffmpeg -i render/lucas-ep1-signal.mp4 -vf "blackdetect=d=0.3:pix_th=0.05" -an -f null -

```

## Briefing Schema (YAML or JSON)

```yaml
id: lucas-ep1-signal
title: "EP. 1 — The Signal"
series: "YOU DECIDE — Lucas, 17"
lang: en              # en | pt-BR  (or omit to auto-detect; `language` is also accepted)
style: auto           # 2d | 3d | auto  (auto: horror→3d, sports/everything else→2d)
niche: sports         # optional hint for auto (e.g. horror, sports)
hook: "YOU CHOSE B... and the stadium lights died."
caption: "Episode 1 #youdecide"
scenes:
  - id: stadium
    env: stadium      # bedroom | hallway | street | neighborhood | stadium | gas_station
    at_word: "YOU"    # accent-insensitive word in narracao.json
    occurrence: 1     # 1-based
    action: idle      # idle | walk | jog | sprint | talk | torch | sit | clip name
    notes: "floodlights, crowd, penalty"
choice:
  question: "WHAT DOES HE DO?"
  a: "Take the shot in the dark"
  b: "Drop the ball and run"
  at_word: "OPTION"
impacts: []
impacts_at_words: ["DARK"]

```

## Trend-Mining Plugins

Convert a trend entry into a briefing YAML:

```bash
./bin/from-trend --miner manual --id trend-001 --out briefings/trend-001.yaml

```

* `manual`: reads `examples/trends.json` offline.
* `stub-tiktok`: documents the future `yt-dlp` + `faster-whisper` hook and throws unless a local fixture is provided.

## Credits & License

* 3D Character & Animation Packs: CC0 1.0 — Models by @Quaternius
* Code: MIT License (see `LICENSE`)

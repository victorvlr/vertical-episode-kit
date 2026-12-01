# Skill: Vertical Episode Render Kit

## When to Use
Use this skill when generating a 1080×1920, 30 fps TikTok-style vertical 3D story episode from a YAML or JSON briefing, or when converting a trend item into a briefing and rendering it locally.

## Inputs
- A briefing file (`.yaml` or `.json`) matching `src/schema.ts`: `id`, `title`, `series`, `style` (`2d` | `3d` | `auto`, default `auto`: horror/terror/mystery/creepy → 3D; football/sports/action and everything else → 2D), optional `niche`, `lang` (`en` | `pt-BR`, default `en`, auto-detected if omitted; `language` is an alias), optional `voice`, `hook`, `caption`, `scenes[]` (`id`, `env`, `at_word`, `occurrence`, `action`, `notes`), `choice` (`question`, `a`, `b`, `at_word`), and optional `impacts` / `impacts_at_words`.
- CC0 character and animation assets in `public/models/hero/` and `public/anims/UAL1_Standard.glb`.

## Exact Commands

1. **Install dependencies**
   ```bash
   npm install
   python3 -m venv .venv
   .venv/bin/pip install edge-tts==7.3.1 numpy

```

2. **Extract CC0 assets** (after downloading `UBC_Standard.zip` and `UAL1_Standard.zip` from Quaternius itch.io into `./downloads`)
```bash
./scripts/fetch-assets.sh ./downloads

```


3. **Smoke test (required before full render)**
```bash
npm run smoke

```


4. **Render an episode**
```bash
./bin/render-episode examples/sample-briefing.yaml         # English
./bin/render-episode examples/sample-briefing.pt-BR.yaml   # Portuguese football → 2D
./bin/render-episode examples/sample-horror.yaml            # horror → 3D

```


5. **QA stills & black-frame check**
```bash
./bin/stills Episode 0.4 30 300 900
ffmpeg -i render/<id>.mp4 -vf "blackdetect=d=0.3:pix_th=0.05" -an -f null -

```


6. **Generate a briefing from a trend**
```bash
./bin/from-trend --miner manual --id trend-001 --out briefings/trend-001.yaml

```



## Hard Constraints

* **Output directory**: Always render MP4s into `render/`. Never write to `out/`, `dist/`, or `build/`.
* **Software GL**: Always pass `--gl=swangle` and `--concurrency=6` on software-only machines (`--gl=angle` fails there).
* **Renderer**: Football/sports/high-movement → 2D (original vector characters, no real players or club crests). Horror and similar atmospheres → 3D. Respect an explicit `style` when set.
* **CC0 only**: Only use Quaternius CC0 base characters/animations and procedural Three.js primitives. Never add copyrighted characters, non-CC0 assets, or stock audio/video.
* **Word-locked cuts**: Bind all scene cuts, impacts, and the A/B card to real timestamps via `momento(narr, word, occurrence)`. Never hard-code guessed seconds.
* **Captions & TikTok Safe Area**: Keep all vital UI out of the top `150px` and bottom `250px`. Render captions in ~3-word blocks (breaking on >0.35 s pauses or punctuation), uppercase, `#FFE600` active word, heavy black stroke, ~78 px font, default `y=1250`.
* **A/B End Card**: Red `#e63946` for A, blue `#3a6df0` for B, CTA `"Comenta A ou B"` (pt) or `"Comment A or B"` (en), sliding in at `choice.at_word`.
* **Warmup**: Always include `<Warmup />` inside every `<ThreeCanvas>` to prevent a black first frame.

## Registering a New Trend Miner

1. Create `src/plugins/<name>.ts` implementing `TrendMiner` (`name`, `harvest`, `toBriefing`).
2. Call `registerMiner(myMiner)` and import the module in `src/plugins/index.ts`.
3. Invoke via `./bin/from-trend --miner <name> --id <item-id> --out briefings/<out>.yaml`.

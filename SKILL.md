# Skill: Vertical Episode Render Kit

## When to Use
Use this skill when generating a 1080×1920, 30 fps TikTok-style vertical 3D story episode from a YAML or JSON briefing, or when converting a trend item into a briefing and rendering it locally.

## Inputs
- A briefing file (`.yaml` or `.json`) matching `src/schema.ts`: `id`, `title`, `series`, `style` (`2d` | `3d` | `auto`, default `auto`: horror/terror/mystery/creepy → 3D; football/sports/action and everything else → 2D), optional `niche`, `lang` (see Supported languages; default `en`, auto-detected if omitted; `language` is an alias), optional `voice`, `hook`, `caption`, `scenes[]` (`id`, `env`, `at_word`, `occurrence`, `action`, `notes`), `choice` (`question`, `a`, `b`, `at_word`), and optional `impacts` / `impacts_at_words`.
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
./bin/render-episode examples/sample-briefing.es.yaml       # Spanish football → 2D

```


5. **Quality gates (required before / as part of a full render)**
```bash
./bin/qa --profile smoke          # code, character, framing, caption constants, assets
./bin/qa --profile full --ep-dir public/ep   # also sync + audio (70–90s) after narration
```

`./bin/render-episode` runs the full gate automatically and fails closed.

6. **QA stills & black-frame check**
```bash
./bin/stills Episode 0.4 30 300 900
ffmpeg -i render/<id>.mp4 -vf "blackdetect=d=0.3:pix_th=0.05" -an -f null -

```


7. **Generate a briefing from a trend**
```bash
./bin/from-trend --miner manual --id trend-001 --out briefings/trend-001.yaml

```



## Hard Constraints

* **Output directory**: Always render MP4s into `render/`. Never write to `out/`, `dist/`, or `build/`.
* **Software GL**: Always pass `--gl=swangle` and `--concurrency=6` on software-only machines (`--gl=angle` fails there).
* **Renderer**: Football/sports/high-movement → 2D (original vector characters, no real players or club crests). Horror and similar atmospheres → 3D. Respect an explicit `style` when set.
* **CC0 only**: Only use Quaternius CC0 base characters/animations and procedural Three.js primitives. Never add copyrighted characters, non-CC0 assets, or stock audio/video.
* **Word-locked cuts**: Bind all scene cuts, impacts, and the A/B card to real timestamps via `momento(narr, word, occurrence)`. Never hard-code guessed seconds.
* **Quality gates**: Run `./bin/qa` (or `./bin/render-episode`, which calls it). Do not ship a render that the gates rejected.
* **Captions & TikTok Safe Area**: Keep all vital UI out of the top `150px` and bottom `250px`. Render captions in ~3-word blocks (breaking on >0.35 s pauses or punctuation), uppercase, `#FFE600` active word, heavy black stroke, ~78 px font, default `y=1250`.
* **A/B End Card**: Red `#e63946` for A, blue `#3a6df0` for B, CTA `"Comenta A ou B"` (pt) or `"Comment A or B"` (en), sliding in at `choice.at_word`.
* **Warmup**: Always include `<Warmup />` inside every `<ThreeCanvas>` to prevent a black first frame.

## Registering a New Trend Miner

1. Create `src/plugins/<name>.ts` implementing `TrendMiner` (`name`, `harvest`, `toBriefing`).
2. Call `registerMiner(myMiner)` and import the module in `src/plugins/index.ts`.
3. Invoke via `./bin/from-trend --miner <name> --id <item-id> --out briefings/<out>.yaml`.


## Character quality rules

The 2D rig must never emit a broken puppet. Future agents editing `src/kit2d/` have to keep all of these — do not loosen a limit to "make a pose work"; fix the pose instead.

1. **Locked proportions.** The figure is exactly 7 heads tall (`PROPORTIONS` in `src/kit2d/proportions.ts`). Head / body = 1/7. Limb lengths (thigh, shin, upper arm, forearm, foot) are constants. Do not invent a one-off scale for a single action.
2. **Hard joint limits, clamped in the rig.** `lKnee` / `rKnee` and `lElbow` / `rElbow` are flexion only (never negative, never locked at 0°). `clampJoints()` runs at the end of every pose and again before drawing. In a front view, knees only fold forward: left shin = thigh + knee, right shin = thigh − knee (elbows use the same opposite-sign rule). In a 3/4 / side view (`|facing| > 0.4`), thighs and arms are sagittal: positive swing is forward in the facing direction, and the lower limb is `swing − flex` so joints never hyperextend. `torso` is screen-plane roll; `pitch` is forward lean. Do not use roll to fake a running lean.
3. **Runtime validator.** `assertPose()` runs in `<Character>` on every frame (default `validate={true}`). It checks joint ranges, geometric knee/elbow direction, limb lengths, head/body ratio, posture (spine roll/pitch limits per action, level shoulders on standing poses), and — for planted stances (`idle`, `point`, `tense`) — both feet on the ground **and** the center of mass horizontally over the support feet. A violation **throws** and the Remotion render **fails** with a clear `[code] message`. Never catch this to keep rendering.
4. **Anatomy and silhouette.** Continuous tapered limbs drawn as a single capsule path with a smooth bend — **no visible joint circles** (`DRAW_JOINT_MARKERS` stays false). Shorts and sleeves overlap the hips and shoulders so joints stay covered. Neck, hands (fists on celebrate), and boots with a heel + rounded toe + sole (not a side-view spike). Standing poses keep an upright spine (roll within a few degrees) and a level shoulder line. Walk, run, and kick use a 3/4 view with a forward/back stride, not a front-view legs-splayed sit. Celebrate is a V of fists above the head, not a T-pose.
5. **Tests.** `tests/character.test.ts` samples every action (and briefing aliases such as `jog`) on every frame, plus any new pose a briefing can request. If you add an action, add it to `ACTIONS` / `mapAction` and the sampler or tests will fail.
6. **Original kit only.** Teal / mustard fictional kit. No real players, clubs, crests, or logos.

## Quality gates

`./bin/qa` (also invoked from `./bin/smoke` and `./bin/render-episode`) fails closed with a clear `[GATE/code] message` for every error class we have already hit:

| Gate | What it fails on |
| --- | --- |
| `captions` | Visually glued words / missing spaces (Latin scripts), a line wider than 960px, text in the TikTok safe area (top 150px / bottom 250px), title overlapping captions, caption language not matching `briefing.lang`. CJK is validated by character width, not spaces; Arabic must be RTL. |
| `sync` | A scene/choice/impact `at_word` that is not in the narration, a cut after audio ends, or non-monotonic caption timings. |
| `framing` | Character head or feet outside the 1080×1920 frame on sampled poses; 3D `CameraRig` using `useEffect` (the first-frame-at-the-ground bug) or a lookAt aimed at the ground/sky; title overlapping captions. |
| `audio` | Missing or silent narration, duration outside 70–90s on a full render, clipped peaks, music louder than narration, a language with no voice fallback wired up. |
| `assets` | Missing or broken/external `.glb`/texture symlinks (the Remotion 404 bug); asset paths that look like real teams or copyrighted properties. |
| `code` | Leftover Markdown fences or broken hook generics (`useRef>(...)`) in `src/` — typical Gemini extraction breakage — plus `tsc --noEmit` in smoke. |
| `character` | Any sampled 2D pose that violates the character quality rules above. |

Profiles: `--profile smoke` (no episode audio required), `--profile pre` / `full` (needs `public/ep`), `--profile post --mp4 render/<id>.mp4`. Tests live in `tests/qa.test.ts`.

## Supported languages

English (`en`, default) is the primary market. `lang` is auto-detected from script text when omitted. Each row was probed with edge-tts on this kit; voices that never returned audio are dropped, flaky ones stay last in the fallback list and are retried.

| `lang` | Name | Default voice (fallbacks) | Captions |
| --- | --- | --- | --- |
| `en` (aliases: `en-US`) | English (US) | en-US-GuyNeural (Christopher, Andrew) | Latin, LTR, uppercase |
| `pt-BR` (aliases: `pt`) | Portuguese (Brazil) | pt-BR-AntonioNeural (Francisca) | Latin, LTR, uppercase |
| `es` (aliases: `es-ES`) | Spanish (Spain) | es-ES-AlvaroNeural (Elvira, then MX Jorge/Dalia) | Latin, LTR, uppercase |
| `es-MX` | Spanish (Mexico) | es-MX-JorgeNeural (Dalia, then ES Alvaro/Elvira) | Latin, LTR, uppercase |
| `fr-FR` (aliases: `fr`) | French | fr-FR-HenriNeural (Denise). *Dropped: Alain (no audio).* | Latin, LTR, uppercase |
| `de-DE` (aliases: `de`) | German | de-DE-ConradNeural (Amala, Katja) | Latin, LTR, uppercase |
| `it-IT` (aliases: `it`) | Italian | it-IT-DiegoNeural (Isabella, Elsa) | Latin, LTR, uppercase |
| `ja-JP` (aliases: `ja`) | Japanese | ja-JP-KeitaNeural (Nanami) | CJK characters, Noto Sans CJK JP |
| `ko-KR` (aliases: `ko`) | Korean | ko-KR-InJoonNeural (SunHi) | CJK characters, Noto Sans CJK KR |
| `zh-CN` (aliases: `zh`) | Chinese (Simplified) | zh-CN-YunxiNeural (Xiaoxiao, Yunyang) | CJK characters, Noto Sans CJK SC |
| `hi-IN` (aliases: `hi`) | Hindi | hi-IN-SwaraNeural (Madhur, *flaky — retried*) | Devanagari, Noto Sans Devanagari |
| `ar` (aliases: `ar-SA`, `ar-EG`) | Arabic | ar-SA-HamedNeural (Zariyah, Salma, Shakir *flaky*) | RTL, Noto Sans Arabic |
| `ru-RU` (aliases: `ru`) | Russian | ru-RU-DmitryNeural (Svetlana) | Cyrillic, Noto Sans |
| `tr-TR` (aliases: `tr`) | Turkish | tr-TR-AhmetNeural (Emel) | Latin, LTR, uppercase |
| `id-ID` (aliases: `id`) | Indonesian | id-ID-ArdiNeural (Gadis) | Latin, LTR, uppercase |

The registry, UI strings, and caption rules live in `src/i18n.ts`. Voices are mirrored to `scripts/voices.json` for `scripts/narrar`. A sample briefing exists at `examples/sample-briefing.es.yaml`. `LanguagePreview` stills (`qa/sample-es-f30.png`, `qa/sample-zh-CN-f30.png`) check typography.


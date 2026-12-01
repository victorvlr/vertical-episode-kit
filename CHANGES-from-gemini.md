# Changes from Gemini's original output

Only clear breakage needed to install, typecheck, or test was fixed. Functional design was left as emitted.

## Extraction cleanup

- `tests/pipeline.test.ts`: stripped a trailing Markdown fence and `---` that were part of the Gemini answer wrapper after the last file, not of the test source.

## TypeScript fixes (required for `tsc --noEmit`)

1. `src/kit/Personagem.tsx` — Gemini emitted `const actionsRef = useRef>(new Map());`, which TypeScript parsed as a `>` comparison (so `actionsRef` was a `boolean` and `.current` failed). Restored the intended generic:

   `const actionsRef = useRef<Map<string, THREE.AnimationAction>>(new Map());`

2. `src/kit/Personagem.tsx` — `mesh.bindMatrix` is not on `THREE.Mesh`. After the existing `isSkinnedMesh` check, bind using a `THREE.SkinnedMesh` alias:

   `const skinned = mesh as THREE.SkinnedMesh; skinned.bind(bodySkeleton, skinned.bindMatrix);`

3. `src/episodes/Episode.tsx` — Remotion's `Composition` requires props to extend `Record<string, unknown>`. Changed `EpisodeProps` from an `interface` to:

   `export type EpisodeProps = { briefing; narracao; qualidade?; dpr? } & Record<string, unknown>;`

   This unblocks `src/Root.tsx` (`component={Episode}` and `calculateMetadata`).

## Not changed

- Pipeline, schema, plugins, Remotion kit, CLIs, sample briefing, and README/SKILL/ASSETS text were left as Gemini wrote them.
- No assets were added to the repo; Quaternius CC0 packs are still fetched via `scripts/fetch-assets.sh`.

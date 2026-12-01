# 3D Assets (CC0 1.0 Only)

This project uses **only** CC0 1.0 public-domain 3D character and animation packs from Quaternius (optional credit: `Models by @Quaternius`). Do not add copyrighted characters, non-CC0 meshes, or stock music/video.

## Official Download URLs

Download these two free ZIP archives manually from itch.io (no scraped mirrors, no paid packs):

1. **Universal Base Characters [Standard]**
   - URL: https://quaternius.itch.io/universal-base-characters
   - Expected filename: `UBC_Standard.zip`
2. **Universal Animation Library [Standard]**
   - URL: https://quaternius.itch.io/universal-animation-library
   - Expected filename: `UAL1_Standard.zip`

## Expected Layout After Extraction

Place both ZIPs in `./downloads/` (or pass their directory to `./scripts/fetch-assets.sh`) and run:

```bash
./scripts/fetch-assets.sh ./downloads

```

The script maps the extracted files to:

* `public/models/hero/Superhero_Male_FullBody.gltf` (plus its `.bin` and 1024px textures if present)
* `public/models/hero/Hair_SimpleParted.gltf`
* `public/models/hero/Hair_Buzzed.gltf`
* `public/anims/UAL1_Standard.glb` (43 animation clips sharing the exact same skeleton — no retargeting required)

## Notes on Clothing & Environments

* The base body mesh is underwear-only; `src/kit/Personagem.tsx` shader-paints the hoodie, pants, shoes, and optional jersey number directly from vertex positions and skin weights, and re-binds the hair mesh to the body skeleton.
* All environments (`bedroom`, `hallway`, `street`, `neighborhood`, `stadium`, `gas_station`), props, floodlights, rain, and instanced crowds are generated procedurally from Three.js primitives.

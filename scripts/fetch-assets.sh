#!/usr/bin/env bash
set -euo pipefail

SRC_DIR="${1:-./downloads}"
HERO_DIR="public/models/hero"
ANIM_DIR="public/anims"

UBC_ZIP="${SRC_DIR}/UBC_Standard.zip"
UAL_ZIP="${SRC_DIR}/UAL1_Standard.zip"

echo "=== Vertical Episode Kit: CC0 Asset Extractor ==="
echo "Official CC0 1.0 sources (Models by @Quaternius):"
echo "  1) Universal Base Characters [Standard]: https://quaternius.itch.io/universal-base-characters -> UBC_Standard.zip"
echo "  2) Universal Animation Library [Standard]: https://quaternius.itch.io/universal-animation-library -> UAL1_Standard.zip"
echo ""

if [[ ! -f "$UBC_ZIP" || ! -f "$UAL_ZIP" ]]; then
  echo "Missing ZIP archives in ${SRC_DIR}."
  echo "Please download both free ZIPs from the official itch.io pages above and place them in ${SRC_DIR}/"
  exit 1
fi

mkdir -p "$HERO_DIR" "$ANIM_DIR"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "Extracting ${UBC_ZIP}..."
unzip -q -o "$UBC_ZIP" -d "${TMP_DIR}/ubc"

copy_first_match() {
  local search_dir="$1"
  local pattern="$2"
  local dest_dir="$3"
  local found
  found="$(find "$search_dir" -type f -iname "$pattern" | head -n 1 || true)"
  if [[ -n "$found" ]]; then
    cp "$found" "$dest_dir/"
    echo "  Copied $(basename "$found") -> ${dest_dir}/"
  else
    echo "  WARNING: Could not find ${pattern} in ${search_dir}"
  fi
}

copy_first_match "${TMP_DIR}/ubc" "Superhero_Male_FullBody.gltf" "$HERO_DIR"
copy_first_match "${TMP_DIR}/ubc" "Superhero_Male_FullBody.bin" "$HERO_DIR"
copy_first_match "${TMP_DIR}/ubc" "Hair_SimpleParted.gltf" "$HERO_DIR"
copy_first_match "${TMP_DIR}/ubc" "Hair_SimpleParted.bin" "$HERO_DIR"
copy_first_match "${TMP_DIR}/ubc" "Hair_Buzzed.gltf" "$HERO_DIR"
copy_first_match "${TMP_DIR}/ubc" "Hair_Buzzed.bin" "$HERO_DIR"

# Copy 1024px textures if present, else any png textures referenced by gltf
while IFS= read -r tex; do
  cp "$tex" "$HERO_DIR/"
done < <(find "${TMP_DIR}/ubc" -type f -iname "*.png" \( -path "*1024*" -o -path "*glTF*" -o -path "*GLTF*" \))

echo "Extracting ${UAL_ZIP}..."
unzip -q -o "$UAL_ZIP" -d "${TMP_DIR}/ual"
copy_first_match "${TMP_DIR}/ual" "UAL1_Standard.glb" "$ANIM_DIR"

echo "Done. Verify files in ${HERO_DIR} and ${ANIM_DIR}."

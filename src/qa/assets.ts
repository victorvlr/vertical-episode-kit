import fs from "node:fs";
import path from "node:path";
import { REQUIRED_3D_ASSETS } from "../kit/layout";
import { Finding, finding } from "./types";

/** Filenames and asset paths must not reference real clubs, players, or copyrighted properties. */
export const FORBIDDEN_ASSET_PATTERN =
  /\b(messi|neymar|ronaldo|mbapp[eé]|haaland|barcelona|real[\s._-]*madrid|manchester|liverpool|chelsea|juventus|bayern|psg|flamengo|palmeiras|corinthians|champions[\s._-]*league|premier[\s._-]*league|adidas|nike[\s._-]*(swoosh|crest)|disney|pikachu|mario|spider[\s._-]*man|goku|pokemon)\b/i;

function isExternalOrBrokenSymlink(filePath: string, root: string): string | null {
  let st: fs.Stats;
  try {
    st = fs.lstatSync(filePath);
  } catch {
    return `missing: ${path.relative(root, filePath)}`;
  }
  if (st.isSymbolicLink()) {
    let real: string;
    try {
      real = fs.realpathSync(filePath);
    } catch {
      return `broken symlink (the 3D 404 bug): ${path.relative(root, filePath)} -> ${fs.readlinkSync(filePath)}`;
    }
    const rootReal = fs.realpathSync(root);
    if (!real.startsWith(rootReal + path.sep) && real !== rootReal) {
      return `symlink escapes the project (would 404 in Remotion): ${path.relative(root, filePath)} -> ${real}`;
    }
  }
  if (!fs.existsSync(filePath)) return `missing: ${path.relative(root, filePath)}`;
  return null;
}

function walkFiles(dir: string, acc: string[] = [], depth = 0): string[] {
  if (depth > 8 || !fs.existsSync(dir)) return acc;
  let entries: fs.Dirent[] = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    if (e.name === "node_modules" || e.name === ".git" || e.name === ".venv") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, acc, depth + 1);
    else acc.push(p);
  }
  return acc;
}

export function checkRequired3d(root: string, required: boolean): Finding[] {
  const out: Finding[] = [];
  for (const rel of REQUIRED_3D_ASSETS) {
    const abs = path.join(root, rel);
    const err = isExternalOrBrokenSymlink(abs, root);
    if (err) {
      out.push(finding("assets", "missing-glb", err, required ? "error" : "warn"));
    }
  }
  // If a gltf exists, referenced textures should exist too and not be external symlinks.
  const gltf = path.join(root, "public/models/hero/Superhero_Male_FullBody.gltf");
  if (fs.existsSync(gltf) && !fs.lstatSync(gltf).isSymbolicLink()) {
    try {
      const json = JSON.parse(fs.readFileSync(gltf, "utf8")) as { images?: { uri?: string }[]; buffers?: { uri?: string }[] };
      const uris = [...(json.images ?? []), ...(json.buffers ?? [])].map((x) => x.uri).filter(Boolean) as string[];
      for (const uri of uris) {
        if (/^https?:/i.test(uri)) continue;
        const abs = path.join(path.dirname(gltf), uri);
        const err = isExternalOrBrokenSymlink(abs, root);
        if (err) out.push(finding("assets", "missing-glb", `texture/buffer ${uri}: ${err}`, required ? "error" : "warn"));
      }
    } catch {
      // ignore parse issues on binary or short fixtures
    }
  }
  return out;
}

export function checkForbiddenAssets(root: string): Finding[] {
  const out: Finding[] = [];
  const publicDir = path.join(root, "public");
  const files = walkFiles(publicDir);
  for (const file of files) {
    const rel = path.relative(root, file);
    if (FORBIDDEN_ASSET_PATTERN.test(rel)) {
      out.push(finding("assets", "copyrighted-asset", `Asset path looks like a real-team or copyrighted property: ${rel}`));
    }
  }
  return out;
}

export function checkAssets(root: string, opts: { require3d?: boolean } = {}): Finding[] {
  return [...checkRequired3d(root, opts.require3d === true), ...checkForbiddenAssets(root)];
}

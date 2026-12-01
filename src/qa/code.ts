import fs from "node:fs";
import path from "node:path";
import { Finding, finding } from "./types";

const SOURCE_EXTS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const HOOKS = ["Ref", "State", "Memo", "Callback", "LayoutEffect", "Effect"];
const BROKEN_GENERIC = new RegExp("use(?:" + HOOKS.join("|") + ")>\\(");
const FENCE = new RegExp("`" + "`" + "`");

function walk(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === ".git" || e.name === ".venv" || e.name === "render") continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (SOURCE_EXTS.has(path.extname(e.name))) acc.push(p);
  }
  return acc;
}

export function checkSourceText(relPath: string, source: string): Finding[] {
  const out: Finding[] = [];
  if (FENCE.test(source)) {
    out.push(finding("code", "markdown-fence", `${relPath} contains a leftover Markdown fence (three backticks) — typical Gemini extraction breakage`));
  }
  if (BROKEN_GENERIC.test(source)) {
    out.push(finding("code", "broken-generic", `${relPath} has a broken hook generic (a hook like useRef with the type argument eaten) — typography ate the type argument`));
  }
  // A TypeScript file that starts with a markdown document separator and a heading is almost always a bad extract.
  if (/^---\s*\n#/.test(source)) {
    out.push(finding("code", "markdown-fence", `${relPath} starts like a Markdown document (--- / #)`));
  }
  return out;
}

export function checkCode(root: string): Finding[] {
  const out: Finding[] = [];
  for (const dir of ["src", "scripts"]) {
    for (const file of walk(path.join(root, dir))) {
      const source = fs.readFileSync(file, "utf8");
      out.push(...checkSourceText(path.relative(root, file), source));
    }
  }
  return out;
}

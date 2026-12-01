import fs from "node:fs";
import path from "node:path";
import { Briefing, loadBriefingFile } from "./schema";

export function compileNarrationScript(briefing: Briefing): string {
  const parts: string[] = [];

  // 1. Hook must land in the first two spoken seconds
  parts.push(briefing.hook.trim());

  // 2. Scene beats
  for (const scene of briefing.scenes) {
    if (scene.narration && scene.narration.trim().length > 0) {
      parts.push(scene.narration.trim());
    } else if (scene.notes && scene.notes.trim().length > 0) {
      const beat =
        briefing.language === "pt"
          ? `Na cena de ${scene.id}, ${scene.notes}.`
          : `At the ${scene.id}, ${scene.notes}.`;
      parts.push(beat);
    }
  }

  // 3. A/B Choice + language-matched CTA
  if (briefing.language === "pt") {
    parts.push(
      `${briefing.choice.question ?? "O que você faria?"} ` +
        `Opção A: ${briefing.choice.a}. ` +
        `Opção B: ${briefing.choice.b}. ` +
        `Comenta A ou B.`
    );
  } else {
    parts.push(
      `${briefing.choice.question ?? "What would you do?"} ` +
        `Option A: ${briefing.choice.a}. ` +
        `Option B: ${briefing.choice.b}. ` +
        `Comment A or B.`
    );
  }

  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function main() {
  const args = process.argv.slice(2);
  const briefingPath = args[0];
  if (!briefingPath) {
    console.error("Usage: tsx src/compile-script.ts <briefing.yaml|json> [--out-dir public/ep]");
    process.exit(1);
  }
  const outIdx = args.indexOf("--out-dir");
  const outDir = outIdx !== -1 && args[outIdx + 1] ? args[outIdx + 1]! : "public/ep";

  const briefing = loadBriefingFile(briefingPath);
  const script = compileNarrationScript(briefing);

  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "roteiro.txt"), script + "\n", "utf-8");
  fs.writeFileSync(path.join(outDir, "briefing.json"), JSON.stringify(briefing, null, 2) + "\n", "utf-8");

  const wordCount = script.split(/\s+/).filter(Boolean).length;
  console.log(`[compile-script] id=${briefing.id} lang=${briefing.language} words=${wordCount} -> ${outDir}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

import path from "node:path";
import { spawnSync } from "node:child_process";
import { formatReport, runGates } from "./index";
import type { QaProfile } from "./types";

function arg(flag: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(flag);
  if (i === -1) return fallback;
  return process.argv[i + 1] ?? fallback;
}

function has(flag: string): boolean {
  return process.argv.includes(flag);
}

const profile = (arg("--profile", "smoke") ?? "smoke") as QaProfile;
const root = path.resolve(arg("--root", process.cwd())!);
const skipTsc = has("--skip-tsc");

const report = runGates({
  root,
  epDir: arg("--ep-dir"),
  briefingPath: arg("--briefing"),
  mp4Path: arg("--mp4"),
  stills: [],
  profile,
  require3d: has("--require-3d"),
  skipTsc,
});

console.log(formatReport(report));
if (report.findings.length) {
  const errors = report.findings.filter((f) => f.severity === "error").length;
  const warns = report.findings.filter((f) => f.severity === "warn").length;
  console.log(`\n${errors} error(s), ${warns} warning(s).`);
}

if (!skipTsc && (profile === "smoke" || profile === "full" || profile === "pre")) {
  console.log("\n=== typecheck (tsc --noEmit) ===");
  const tsc = spawnSync("npx", ["tsc", "--noEmit"], { cwd: root, stdio: "inherit" });
  if (tsc.status !== 0) {
    console.error("Quality gate failed: tsc reported type errors.");
    process.exit(tsc.status ?? 1);
  }
}

if (!report.ok) {
  console.error("Quality gate failed.");
  process.exit(1);
}

console.log("Quality gates passed.");

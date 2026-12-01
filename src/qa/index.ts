import fs from "node:fs";
import path from "node:path";
import { Briefing } from "../schema";
import { Narracao } from "../kit/narracao";
import { LANGS } from "../i18n";
import { checkCaptions } from "./captions";
import { checkSync } from "./sync";
import { checkFraming } from "./framing";
import { checkAudioFiles, checkMixConstants, checkVoiceFallback } from "./audio";
import { checkAssets } from "./assets";
import { checkCode } from "./code";
import { checkCharacter } from "./character";
import { Finding, GateReport, QaOptions, summarize } from "./types";

export * from "./types";
export * from "./captions";
export * from "./sync";
export * from "./framing";
export * from "./audio";
export * from "./assets";
export * from "./code";
export * from "./character";

function readJson<T>(file: string): T | undefined {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8")) as T;
}

export function loadEpisodeInputs(epDir: string): { briefing?: Briefing; narracao?: Narracao } {
  return {
    briefing: readJson<Briefing>(path.join(epDir, "briefing.json")),
    narracao: readJson<Narracao>(path.join(epDir, "narracao.json")),
  };
}

export function runGates(opts: QaOptions): GateReport {
  const findings: Finding[] = [];
  const profile = opts.profile;
  const epDir = opts.epDir ? path.resolve(opts.root, opts.epDir) : undefined;
  const loaded = epDir ? loadEpisodeInputs(epDir) : {};
  const briefing = loaded.briefing;
  const narracao = loaded.narracao;
  const require3d = opts.require3d === true || briefing?.style === "3d";

  const runSmoke = profile === "smoke" || profile === "pre" || profile === "full";
  const runPre = profile === "pre" || profile === "full";
  const runFull = profile === "full";
  const runPost = profile === "post" || profile === "full";

  if (runSmoke) {
    findings.push(...checkCode(opts.root));
    findings.push(...checkCharacter());
    findings.push(...checkFraming(opts.root));
    findings.push(...checkCaptions({ briefing, narracao }));
    findings.push(...checkAssets(opts.root, { require3d }));
    findings.push(...checkMixConstants(opts.root));
    const voicesSrc = fs.existsSync(path.join(opts.root, "scripts/voices.json"))
      ? fs.readFileSync(path.join(opts.root, "scripts/voices.json"), "utf8")
      : "";
    for (const lang of LANGS) {
      findings.push(...checkVoiceFallback(lang, voicesSrc));
    }
  }

  if (runPre) {
    if (briefing && narracao) findings.push(...checkSync(briefing, narracao));
    else if (runFull) {
      findings.push({
        gate: "sync",
        code: "missing-word",
        message: `No briefing.json / narracao.json in ${opts.epDir ?? "(no --ep-dir)"} — cannot validate word-locked cuts`,
        severity: "error",
      });
    }
    if (epDir) {
      findings.push(
        ...checkAudioFiles({
          epDir,
          narracao,
          lang: briefing?.lang,
          enforceDuration: runFull,
        }),
      );
    }
  }

  if (runPost && opts.mp4Path) {
    const mp4 = path.resolve(opts.root, opts.mp4Path);
    if (!fs.existsSync(mp4)) {
      findings.push({
        gate: "audio",
        code: "missing-narration",
        message: `Rendered MP4 is missing: ${opts.mp4Path}`,
        severity: "error",
      });
    }
  }

  return summarize(findings);
}

export function formatReport(report: GateReport): string {
  if (report.findings.length === 0) return "All quality gates passed.";
  return report.findings
    .map((f) => `[${f.severity.toUpperCase()}] ${f.gate}/${f.code}: ${f.message}`)
    .join("\n");
}

export type GateId = "captions" | "sync" | "framing" | "audio" | "assets" | "code" | "character";

export type Finding = {
  gate: GateId;
  code: string;
  message: string;
  severity: "error" | "warn";
};

export type GateReport = {
  ok: boolean;
  findings: Finding[];
};

export type QaProfile = "smoke" | "pre" | "full" | "post";

export type QaOptions = {
  root: string;
  epDir?: string;
  briefingPath?: string;
  mp4Path?: string;
  stills?: string[];
  profile: QaProfile;
  /** When true, 3D asset gaps are errors even for 2D briefings. */
  require3d?: boolean;
  /** Skip tsc (unit tests). bin/qa --profile smoke|full still runs it unless set. */
  skipTsc?: boolean;
};

export const finding = (gate: GateId, code: string, message: string, severity: "error" | "warn" = "error"): Finding => ({
  gate,
  code,
  message,
  severity,
});

export function summarize(findings: Finding[]): GateReport {
  return { ok: findings.every((f) => f.severity !== "error"), findings };
}

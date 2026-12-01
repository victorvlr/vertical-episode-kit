import fs from "node:fs";
import yaml from "js-yaml";
import { Lang, detectLanguage, normalizeLang, defaultVoiceFor, t } from "./i18n";
import { StyleChoice, normalizeStyle } from "./style";

export type { StyleChoice, RenderStyle } from "./style";

export type { Lang };
/** @deprecated Use Lang ("en" | "pt-BR"). Kept as an alias for older imports. */
export type Language = Lang;

export type EnvType =
  | "bedroom"
  | "hallway"
  | "street"
  | "neighborhood"
  | "stadium"
  | "gas_station";

export interface SceneBriefing {
  id: string;
  env: EnvType;
  at_word: string;
  occurrence?: number;
  action: string;
  notes?: string;
  narration?: string;
  power?: number;
  rain?: boolean;
}

export interface ChoiceBriefing {
  question?: string;
  a: string;
  b: string;
  at_word: string;
  occurrence?: number;
}

export interface Briefing {
  id: string;
  title: string;
  series: string;
  lang: Lang;
  voice?: string;
  hook: string;
  caption: string;
  style: StyleChoice;
  niche?: string;
  scenes: SceneBriefing[];
  choice: ChoiceBriefing;
  impacts?: number[];
  impacts_at_words?: string[];
}

const VALID_ENVS = new Set<EnvType>([
  "bedroom",
  "hallway",
  "street",
  "neighborhood",
  "stadium",
  "gas_station",
]);

function assertNonEmptyString(val: unknown, field: string): string {
  if (typeof val !== "string" || val.trim().length === 0) {
    throw new Error(`Briefing validation error: "${field}" must be a non-empty string.`);
  }
  return val.trim();
}


function collectDetectableText(obj: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const key of ["hook", "caption", "title", "series", "niche"] as const) {
    if (typeof obj[key] === "string") parts.push(obj[key] as string);
  }
  if (Array.isArray(obj.scenes)) {
    for (const sc of obj.scenes) {
      if (sc && typeof sc === "object") {
        const rec = sc as Record<string, unknown>;
        if (typeof rec.narration === "string") parts.push(rec.narration);
        if (typeof rec.notes === "string") parts.push(rec.notes);
      }
    }
  }
  if (obj.choice && typeof obj.choice === "object") {
    const ch = obj.choice as Record<string, unknown>;
    for (const key of ["question", "a", "b"] as const) {
      if (typeof ch[key] === "string") parts.push(ch[key] as string);
    }
  }
  return parts.join("\n");
}

function resolveBriefingLang(obj: Record<string, unknown>): Lang {
  const explicit = normalizeLang(obj.lang ?? obj.language);
  if (explicit) return explicit;
  return detectLanguage(collectDetectableText(obj));
}

export function validateBriefing(raw: unknown): Briefing {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Briefing validation error: root must be a YAML/JSON object.");
  }
  const obj = raw as Record<string, unknown>;

  const id = assertNonEmptyString(obj.id, "id");
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new Error(`Briefing validation error: "id" (${id}) must contain only letters, numbers, hyphens, or underscores.`);
  }

  const title = assertNonEmptyString(obj.title, "title");
  const series = assertNonEmptyString(obj.series, "series");

  const lang = resolveBriefingLang(obj);
  const style = normalizeStyle(obj.style) ?? "auto";
  const niche = typeof obj.niche === "string" && obj.niche.trim() ? obj.niche.trim() : undefined;

  const voice = typeof obj.voice === "string" && obj.voice.trim() ? obj.voice.trim() : defaultVoiceFor(lang);

  const hook = assertNonEmptyString(obj.hook, "hook");
  const caption = assertNonEmptyString(obj.caption, "caption");

  if (!Array.isArray(obj.scenes) || obj.scenes.length === 0) {
    throw new Error(`Briefing validation error: "scenes" must be a non-empty array.`);
  }

  const scenes: SceneBriefing[] = obj.scenes.map((s, idx) => {
    if (!s || typeof s !== "object" || Array.isArray(s)) {
      throw new Error(`Briefing validation error: scenes[${idx}] must be an object.`);
    }
    const sc = s as Record<string, unknown>;
    const scId = assertNonEmptyString(sc.id, `scenes[${idx}].id`);
    const env = sc.env as EnvType;
    if (!VALID_ENVS.has(env)) {
      throw new Error(
        `Briefing validation error: scenes[${idx}].env ("${String(env)}") must be one of ${Array.from(VALID_ENVS).join(", ")}.`
      );
    }
    const at_word = assertNonEmptyString(sc.at_word, `scenes[${idx}].at_word`);
    const occurrence = sc.occurrence === undefined ? 1 : Number(sc.occurrence);
    if (!Number.isInteger(occurrence) || occurrence < 1) {
      throw new Error(`Briefing validation error: scenes[${idx}].occurrence must be an integer >= 1.`);
    }
    const action = assertNonEmptyString(sc.action, `scenes[${idx}].action`);

    return {
      id: scId,
      env,
      at_word,
      occurrence,
      action,
      notes: typeof sc.notes === "string" ? sc.notes.trim() : undefined,
      narration: typeof sc.narration === "string" ? sc.narration.trim() : undefined,
      power: typeof sc.power === "number" ? sc.power : undefined,
      rain: typeof sc.rain === "boolean" ? sc.rain : undefined,
    };
  });

  if (!obj.choice || typeof obj.choice !== "object" || Array.isArray(obj.choice)) {
    throw new Error(`Briefing validation error: "choice" must be an object.`);
  }
  const ch = obj.choice as Record<string, unknown>;
  const choice: ChoiceBriefing = {
    question:
      typeof ch.question === "string" && ch.question.trim()
        ? ch.question.trim()
        : t(lang).whatWouldYouDo,
    a: assertNonEmptyString(ch.a, "choice.a"),
    b: assertNonEmptyString(ch.b, "choice.b"),
    at_word: assertNonEmptyString(ch.at_word, "choice.at_word"),
    occurrence: ch.occurrence === undefined ? 1 : Number(ch.occurrence),
  };

  const impacts = Array.isArray(obj.impacts)
    ? obj.impacts.map((n, i) => {
        if (typeof n !== "number" || Number.isNaN(n) || n < 0) {
          throw new Error(`Briefing validation error: impacts[${i}] must be a non-negative number.`);
        }
        return n;
      })
    : [];

  const impacts_at_words = Array.isArray(obj.impacts_at_words)
    ? obj.impacts_at_words.map((w, i) => assertNonEmptyString(w, `impacts_at_words[${i}]`))
    : [];

  return {
    id,
    title,
    series,
    lang,
    voice,
    hook,
    caption,
    style,
    niche,
    scenes,
    choice,
    impacts,
    impacts_at_words,
  };
}

export function loadBriefingFile(filePath: string): Briefing {
  const rawText = fs.readFileSync(filePath, "utf-8");
  const parsed = filePath.endsWith(".json") ? JSON.parse(rawText) : yaml.load(rawText);
  return validateBriefing(parsed);
}

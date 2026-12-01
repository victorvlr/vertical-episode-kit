import type { Briefing } from "./schema";

export type RenderStyle = "2d" | "3d";
export type StyleChoice = "2d" | "3d" | "auto";

const HORROR_RE =
  /\b(horror|terror|mystery|mist[eé]rio|creepy|haunted|assombrad[oa]|ghost|fantasma|pesadelo|nightmare|arrepiante|sinister|eerie|macabre|slender|possessed|possu[ií]d[oa]|medo)\b/i;

const SPORTS_RE =
  /\b(football|soccer|futebol|sports?|esporte|action|a[cç][aã]o|penalt(?:y|i)|p[eê]nalti|stadium|est[aá]dio|kick|gol|goal|match|jogo|campeonato|athlete|player|jogador|coach|t[eé]cnico|scout|olheiro)\b/i;

export function normalizeStyle(value: unknown): StyleChoice | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new Error(`Briefing validation error: "style" must be "2d", "3d", or "auto".`);
  }
  const key = value.trim().toLowerCase();
  if (key === "2d" || key === "3d" || key === "auto") return key;
  throw new Error(`Briefing validation error: "style" must be "2d", "3d", or "auto" (got ${JSON.stringify(value)}).`);
}

export function detectStyleFromText(text: string, niche?: string): RenderStyle {
  const blob = `${niche ?? ""}\n${text ?? ""}`;
  if (HORROR_RE.test(blob)) return "3d";
  // Sports, action, and everything else render in 2D — 3D is reserved for horror and similar atmospheres.
  if (SPORTS_RE.test(blob)) return "2d";
  return "2d";
}

export function collectStyleText(briefing: Pick<Briefing, "title" | "series" | "hook" | "caption" | "niche" | "scenes">): string {
  const parts = [briefing.niche, briefing.title, briefing.series, briefing.hook, briefing.caption];
  for (const sc of briefing.scenes) {
    if (sc.narration) parts.push(sc.narration);
    if (sc.notes) parts.push(sc.notes);
  }
  return parts.filter(Boolean).join("\n");
}

/** Resolve the renderer. Explicit style always wins; auto uses niche + keywords. */
export function resolveStyle(briefing: Pick<Briefing, "style" | "niche" | "title" | "series" | "hook" | "caption" | "scenes">): RenderStyle {
  const choice = briefing.style ?? "auto";
  if (choice === "2d" || choice === "3d") return choice;
  return detectStyleFromText(collectStyleText(briefing), briefing.niche);
}

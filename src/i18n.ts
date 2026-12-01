export type Lang = "en" | "pt-BR";

export interface I18nStrings {
  commentCTA: string;
  whatWouldYouDo: string;
  optionA: string;
  optionB: string;
  episodeAbbrev: string;
  atTheScene: (id: string, notes: string) => string;
}

/** UI and narration strings. English is the default / primary market. */
export const I18N: Record<Lang, I18nStrings> = {
  en: {
    commentCTA: "Comment A or B",
    whatWouldYouDo: "WHAT WOULD YOU DO?",
    optionA: "Option A",
    optionB: "Option B",
    episodeAbbrev: "EP.",
    atTheScene: (id, notes) => `At the ${id}, ${notes}.`,
  },
  "pt-BR": {
    commentCTA: "Comenta A ou B",
    whatWouldYouDo: "O QUE VOCÊ FARIA?",
    optionA: "Opção A",
    optionB: "Opção B",
    episodeAbbrev: "EP.",
    atTheScene: (id, notes) => `Na cena de ${id}, ${notes}.`,
  },
};

/** Default edge-tts voices, in fallback order. First entry is the preferred default. */
export const DEFAULT_VOICES: Record<Lang, string[]> = {
  en: ["en-US-GuyNeural", "en-US-ChristopherNeural", "en-US-AndrewNeural"],
  "pt-BR": ["pt-BR-AntonioNeural", "pt-BR-FranciscaNeural"],
};

const PT_WORDS =
  /\b(você|vocês|nao|não|está|estão|esta|opção|opcao|opções|opcoes|comenta|também|tambem|então|entao|porque|muito|ainda|agora|depois|quando|isso|esse|essa|aqui|hoje|pelo|pela|uma|para|são|sao|foi|dos|das|nos|nas|meu|minha|ele|ela|eles|elas|sobre|depois|antes|cobrança|cobranca|estádio|estadio)\b/gi;
const PT_MARKS = /[ãõçáéíóúàâêô]/g;
const EN_WORDS =
  /\b(you|the|and|would|what|comment|option|chose|that|this|with|from|your|they|their|for|was|were|have|not|before|after|stadium|lights)\b/gi;

/** Infer language from briefing/script text. Ties and empty input default to English. */
export function detectLanguage(text: string): Lang {
  const raw = (text ?? "").normalize("NFC").trim();
  if (!raw) return "en";
  const ptHits = (raw.match(PT_WORDS)?.length ?? 0) + (raw.match(PT_MARKS)?.length ?? 0);
  const enHits = raw.match(EN_WORDS)?.length ?? 0;
  return ptHits > enHits ? "pt-BR" : "en";
}

/** Accept `en`, `pt-BR`, `pt`, `en-US`, etc. Returns null when the value is missing/empty. */
export function normalizeLang(value: unknown): Lang | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const key = value.trim().toLowerCase().replace(/_/g, "-");
  if (key === "en" || key === "en-us" || key === "en-gb" || key === "english") return "en";
  if (key === "pt" || key === "pt-br" || key === "portuguese" || key === "portugues" || key === "português") {
    return "pt-BR";
  }
  throw new Error(`Briefing validation error: "lang" must be "en" or "pt-BR" (got ${JSON.stringify(value)}).`);
}

export function defaultVoiceFor(lang: Lang): string {
  return DEFAULT_VOICES[lang][0]!;
}

export function t(lang: Lang): I18nStrings {
  return I18N[lang];
}

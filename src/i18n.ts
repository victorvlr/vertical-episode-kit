/**
 * Language registry for the vertical episode kit.
 * English (`en`) is the default / primary market. Every other entry has verified
 * edge-tts voices (probed on this box), UI strings, and caption rules.
 */

export const LANGS = [
  "en",
  "pt-BR",
  "es",
  "es-MX",
  "fr-FR",
  "de-DE",
  "it-IT",
  "ja-JP",
  "ko-KR",
  "zh-CN",
  "hi-IN",
  "ar",
  "ru-RU",
  "tr-TR",
  "id-ID",
] as const;

export type Lang = (typeof LANGS)[number];

export type ScriptKind = "latin" | "cjk" | "arabic" | "devanagari" | "cyrillic";
export type SplitKind = "space" | "cjk";
export type TextDirection = "ltr" | "rtl";

export interface I18nStrings {
  commentCTA: string;
  whatWouldYouDo: string;
  optionA: string;
  optionB: string;
  episodeAbbrev: string;
  atTheScene: (id: string, notes: string) => string;
}

export interface CaptionRules {
  script: ScriptKind;
  direction: TextDirection;
  split: SplitKind;
  /** Target units per caption block (words, or CJK characters). */
  groupSize: number;
  /** CSS font-family stack that covers this script on a typical Linux box. */
  fonts: string;
  /** Average glyph width as a fraction of font-size (used for wrap / QA). */
  glyphEm: number;
  /** Whether the caption renderer should uppercase the text. */
  uppercase: boolean;
}

export interface VoiceNote {
  voice: string;
  status: "verified" | "flaky" | "dropped";
  detail: string;
}

export interface LangEntry {
  id: Lang;
  name: string;
  aliases: string[];
  /** Voices in fallback order. Only voices that have produced audio on this box. */
  voices: string[];
  ui: I18nStrings;
  captions: CaptionRules;
}

const LATIN_FONTS = "Poppins, Inter, Noto Sans, Arial, sans-serif";
const LATIN: Omit<CaptionRules, "fonts"> & { fonts?: string } = {
  script: "latin",
  direction: "ltr",
  split: "space",
  groupSize: 3,
  fonts: LATIN_FONTS,
  glyphEm: 0.72,
  uppercase: true,
};

const latin = (over: Partial<CaptionRules> = {}): CaptionRules => ({
  ...(LATIN as CaptionRules),
  fonts: LATIN_FONTS,
  ...over,
});

/** Voices that were probed and never returned audio — do not use them. */
export const DROPPED_VOICES: VoiceNote[] = [
  {
    voice: "fr-FR-AlainNeural",
    status: "dropped",
    detail: "NoAudioReceived on every probe (3/3). Not used as a fallback.",
  },
];

/** Voices that returned audio only after retries — kept last in the fallback list. */
export const FLAKY_VOICES: VoiceNote[] = [
  {
    voice: "hi-IN-MadhurNeural",
    status: "flaky",
    detail: "NoAudioReceived on 2/3 probes; succeeded on retry. Last-resort Hindi fallback after Swara.",
  },
  {
    voice: "ar-EG-ShakirNeural",
    status: "flaky",
    detail: "NoAudioReceived on 2/3 probes; succeeded on retry. Last-resort Arabic fallback.",
  },
];

const ui = (
  commentCTA: string,
  whatWouldYouDo: string,
  optionA: string,
  optionB: string,
  episodeAbbrev: string,
  atTheScene: (id: string, notes: string) => string,
): I18nStrings => ({ commentCTA, whatWouldYouDo, optionA, optionB, episodeAbbrev, atTheScene });

export const REGISTRY: Record<Lang, LangEntry> = {
  en: {
    id: "en",
    name: "English (US)",
    aliases: ["en", "en-us", "en-gb", "en-au", "english"],
    voices: ["en-US-GuyNeural", "en-US-ChristopherNeural", "en-US-AndrewNeural"],
    ui: ui("Comment A or B", "WHAT WOULD YOU DO?", "Option A", "Option B", "EP.", (id, notes) => `At the ${id}, ${notes}.`),
    captions: latin(),
  },
  "pt-BR": {
    id: "pt-BR",
    name: "Portuguese (Brazil)",
    aliases: ["pt", "pt-br", "portuguese", "portugues", "português"],
    voices: ["pt-BR-AntonioNeural", "pt-BR-FranciscaNeural"],
    ui: ui("Comenta A ou B", "O QUE VOCÊ FARIA?", "Opção A", "Opção B", "EP.", (id, notes) => `Na cena de ${id}, ${notes}.`),
    captions: latin(),
  },
  es: {
    id: "es",
    name: "Spanish (Spain)",
    aliases: ["es", "es-es", "spanish", "español", "espanol"],
    voices: ["es-ES-AlvaroNeural", "es-ES-ElviraNeural", "es-MX-JorgeNeural", "es-MX-DaliaNeural"],
    ui: ui("Comenta A o B", "¿QUÉ HARÍAS?", "Opción A", "Opción B", "EP.", (id, notes) => `En la escena de ${id}, ${notes}.`),
    captions: latin(),
  },
  "es-MX": {
    id: "es-MX",
    name: "Spanish (Mexico)",
    aliases: ["es-mx", "es-419", "mexican", "español-mx"],
    voices: ["es-MX-JorgeNeural", "es-MX-DaliaNeural", "es-ES-AlvaroNeural", "es-ES-ElviraNeural"],
    ui: ui("Comenta A o B", "¿QUÉ HARÍAS?", "Opción A", "Opción B", "EP.", (id, notes) => `En la escena de ${id}, ${notes}.`),
    captions: latin(),
  },
  "fr-FR": {
    id: "fr-FR",
    name: "French (France)",
    aliases: ["fr", "fr-fr", "french", "français", "francais"],
    voices: ["fr-FR-HenriNeural", "fr-FR-DeniseNeural"],
    ui: ui("Commentez A ou B", "QUE FERIEZ-VOUS ?", "Option A", "Option B", "ÉP.", (id, notes) => `Dans la scène ${id}, ${notes}.`),
    captions: latin(),
  },
  "de-DE": {
    id: "de-DE",
    name: "German (Germany)",
    aliases: ["de", "de-de", "german", "deutsch"],
    voices: ["de-DE-ConradNeural", "de-DE-AmalaNeural", "de-DE-KatjaNeural"],
    ui: ui("Kommentiere A oder B", "WAS WÜRDEST DU TUN?", "Option A", "Option B", "FOLGE", (id, notes) => `In der Szene ${id}: ${notes}.`),
    captions: latin(),
  },
  "it-IT": {
    id: "it-IT",
    name: "Italian (Italy)",
    aliases: ["it", "it-it", "italian", "italiano"],
    voices: ["it-IT-DiegoNeural", "it-IT-IsabellaNeural", "it-IT-ElsaNeural"],
    ui: ui("Commenta A o B", "COSA FARESTI?", "Opzione A", "Opzione B", "EP.", (id, notes) => `Nella scena ${id}, ${notes}.`),
    captions: latin(),
  },
  "ja-JP": {
    id: "ja-JP",
    name: "Japanese",
    aliases: ["ja", "ja-jp", "jp", "japanese", "nihongo"],
    voices: ["ja-JP-KeitaNeural", "ja-JP-NanamiNeural"],
    ui: ui("AかBをコメント", "あなたならどうする？", "選択肢A", "選択肢B", "EP.", (id, notes) => `${id}の場面、${notes}。`),
    captions: {
      script: "cjk",
      direction: "ltr",
      split: "cjk",
      groupSize: 8,
      fonts: "Noto Sans CJK JP, Noto Sans JP, Noto Sans CJK SC, sans-serif",
      glyphEm: 1.0,
      uppercase: false,
    },
  },
  "ko-KR": {
    id: "ko-KR",
    name: "Korean",
    aliases: ["ko", "ko-kr", "kr", "korean"],
    voices: ["ko-KR-InJoonNeural", "ko-KR-SunHiNeural"],
    ui: ui("A 또는 B를 댓글로", "당신은 어떻게 하시겠습니까?", "선택지 A", "선택지 B", "EP.", (id, notes) => `${id} 장면에서, ${notes}.`),
    captions: {
      script: "cjk",
      direction: "ltr",
      split: "cjk",
      groupSize: 8,
      fonts: "Noto Sans CJK KR, Noto Sans KR, Noto Sans CJK SC, sans-serif",
      glyphEm: 1.0,
      uppercase: false,
    },
  },
  "zh-CN": {
    id: "zh-CN",
    name: "Chinese (Simplified)",
    aliases: ["zh", "zh-cn", "zh-hans", "zh-sg", "chinese", "mandarin"],
    voices: ["zh-CN-YunxiNeural", "zh-CN-XiaoxiaoNeural", "zh-CN-YunyangNeural"],
    ui: ui("评论 A 或 B", "你会怎么做？", "选项 A", "选项 B", "EP.", (id, notes) => `在${id}场景，${notes}。`),
    captions: {
      script: "cjk",
      direction: "ltr",
      split: "cjk",
      groupSize: 8,
      fonts: "Noto Sans CJK SC, Noto Sans SC, Noto Sans CJK JP, sans-serif",
      glyphEm: 1.0,
      uppercase: false,
    },
  },
  "hi-IN": {
    id: "hi-IN",
    name: "Hindi (India)",
    aliases: ["hi", "hi-in", "hindi"],
    voices: ["hi-IN-SwaraNeural", "hi-IN-MadhurNeural"],
    ui: ui("A या B कमेंट करें", "आप क्या करते?", "विकल्प A", "विकल्प B", "EP.", (id, notes) => `${id} दृश्य में, ${notes}.`),
    captions: {
      script: "devanagari",
      direction: "ltr",
      split: "space",
      groupSize: 3,
      fonts: "Noto Sans Devanagari, Noto Sans, sans-serif",
      glyphEm: 0.9,
      uppercase: false,
    },
  },
  ar: {
    id: "ar",
    name: "Arabic",
    aliases: ["ar", "ar-sa", "ar-eg", "ar-ae", "arabic"],
    voices: ["ar-SA-HamedNeural", "ar-SA-ZariyahNeural", "ar-EG-SalmaNeural", "ar-EG-ShakirNeural"],
    ui: ui("علّق أ أو ب", "ماذا كنت ستفعل؟", "الخيار أ", "الخيار ب", "حلقة", (id, notes) => `في مشهد ${id}، ${notes}.`),
    captions: {
      script: "arabic",
      direction: "rtl",
      split: "space",
      groupSize: 3,
      fonts: "Noto Sans Arabic, Noto Kufi Arabic, Tahoma, sans-serif",
      glyphEm: 0.85,
      uppercase: false,
    },
  },
  "ru-RU": {
    id: "ru-RU",
    name: "Russian",
    aliases: ["ru", "ru-ru", "russian"],
    voices: ["ru-RU-DmitryNeural", "ru-RU-SvetlanaNeural"],
    ui: ui("Комментируй A или B", "ЧТО БЫ ТЫ СДЕЛАЛ?", "Вариант A", "Вариант B", "ЭП.", (id, notes) => `В сцене ${id}: ${notes}.`),
    captions: latin({
      script: "cyrillic",
      fonts: "Noto Sans, Inter, Arial, sans-serif",
      glyphEm: 0.72,
      uppercase: true,
    }),
  },
  "tr-TR": {
    id: "tr-TR",
    name: "Turkish",
    aliases: ["tr", "tr-tr", "turkish", "türkçe", "turkce"],
    voices: ["tr-TR-AhmetNeural", "tr-TR-EmelNeural"],
    ui: ui("A veya B yorumla", "NE YAPARDIN?", "Seçenek A", "Seçenek B", "BÖL.", (id, notes) => `${id} sahnesinde, ${notes}.`),
    captions: latin(),
  },
  "id-ID": {
    id: "id-ID",
    name: "Indonesian",
    aliases: ["id", "id-id", "indonesian", "bahasa"],
    voices: ["id-ID-ArdiNeural", "id-ID-GadisNeural"],
    ui: ui("Komentari A atau B", "APA YANG AKAN KAMU LAKUKAN?", "Opsi A", "Opsi B", "EP.", (id, notes) => `Di adegan ${id}, ${notes}.`),
    captions: latin(),
  },
};

/** UI and narration strings. English is the default / primary market. */
export const I18N: Record<Lang, I18nStrings> = Object.fromEntries(
  LANGS.map((id) => [id, REGISTRY[id].ui]),
) as Record<Lang, I18nStrings>;

/** Default edge-tts voices, in fallback order. First entry is the preferred default. */
export const DEFAULT_VOICES: Record<Lang, string[]> = Object.fromEntries(
  LANGS.map((id) => [id, REGISTRY[id].voices]),
) as Record<Lang, string[]>;

const ALIAS_TO_LANG: Record<string, Lang> = (() => {
  const map: Record<string, Lang> = {};
  for (const id of LANGS) {
    map[id.toLowerCase()] = id;
    for (const alias of REGISTRY[id].aliases) {
      map[alias.toLowerCase()] = id;
    }
  }
  return map;
})();

const PT_WORDS =
  /\b(você|vocês|nao|não|está|estão|opção|opcao|opções|comenta|também|tambem|então|entao|porque|muito|ainda|agora|depois|quando|isso|esse|essa|aqui|hoje|pelo|pela|uma|para|são|sao|foi|dos|das|meu|minha|ele|ela|eles|sobre|antes|cobrança|cobranca|estádio|estadio|apagaram|luzes|torcida)\b/gi;
const PT_MARKS = /[ãõ]/g;
const ES_WORDS =
  /\b(qué|que|harías|haria|harías|elegiste|opción|opcion|comenta|también|tambien|está|están|porque|pero|como|más|mas|para|una|los|las|del|una|penalti|estadio|luces|apagaron|harías|ustedes|acción|accion)\b/gi;
const ES_MARKS = /[ñ¿¡]/g;
const FR_WORDS =
  /\b(vous|nous|être|etes|êtes|les|une|des|que|feriez|choisi|lumière|lumieres|lumières|stade|éteintes|eteintes|comment|aussi|avec|dans|pour|pas|cette|ceci)\b/gi;
const FR_MARKS = /[êûœëÿ]/g;
const DE_WORDS =
  /\b(und|nicht|ich|ist|das|die|der|den|dem|ein|eine|sich|mit|auf|für|fur|was|würdest|wurdest|tun|gewählt|gewahlt|lichter|stadion)\b/gi;
const DE_MARKS = /[ßäöüÄÖÜ]/g;
const IT_WORDS =
  /\b(che|non|sono|della|delle|questo|questa|cosa|faresti|scelto|luci|stadio|spente|anche|come|più|piu|perché|perche|dove|dopo)\b/gi;
const TR_WORDS =
  /\b(ve|bir|değil|degil|için|icin|bu|şu|su|ile|daha|ama|çok|cok|ne|yapardın|yapardin|seçtin|sectin|stadyum|ışıkları|isiklari)\b/gi;
const TR_MARKS = /[ğüşıĞÜŞİ]/g;
const ID_WORDS =
  /\b(yang|dan|tidak|untuk|dengan|kamu|adalah|ini|itu|akan|apa|sudah|bisa|pada|dari|sebagai|memilih|lampu|stadion|tendangan|lakukan|sebelum)\b/gi;
const EN_WORDS =
  /\b(you|the|and|would|what|comment|option|chose|that|this|with|from|your|they|their|for|was|were|have|not|before|after|stadium|lights|kick)\b/gi;

const hits = (re: RegExp, text: string) => text.match(re)?.length ?? 0;

/**
 * Infer language from briefing/script text.
 * Script (Arabic, Hangul, Kana, Han, Devanagari, Cyrillic) wins first.
 * Latin-script languages are scored on distinctive words/diacritics.
 * Ties and empty input default to English.
 */
export function detectLanguage(text: string): Lang {
  const raw = (text ?? "").normalize("NFC").trim();
  if (!raw) return "en";

  if (/\p{Script=Arabic}/u.test(raw)) return "ar";
  if (/\p{Script=Hangul}/u.test(raw)) return "ko-KR";
  if (/\p{Script=Hiragana}/u.test(raw) || /\p{Script=Katakana}/u.test(raw)) return "ja-JP";
  if (/\p{Script=Devanagari}/u.test(raw)) return "hi-IN";
  if (/\p{Script=Cyrillic}/u.test(raw)) return "ru-RU";
  if (/\p{Script=Han}/u.test(raw)) return "zh-CN";

  const scores: Partial<Record<Lang, number>> = {
    "pt-BR": hits(PT_WORDS, raw) * 3 + hits(PT_MARKS, raw) * 4,
    es: hits(ES_WORDS, raw) * 2 + hits(ES_MARKS, raw) * 5,
    "fr-FR": hits(FR_WORDS, raw) * 2 + hits(FR_MARKS, raw) * 4,
    "de-DE": hits(DE_WORDS, raw) * 2 + hits(DE_MARKS, raw) * 4,
    "it-IT": hits(IT_WORDS, raw) * 3,
    "tr-TR": hits(TR_WORDS, raw) * 3 + hits(TR_MARKS, raw) * 5,
    "id-ID": hits(ID_WORDS, raw) * 3,
    en: hits(EN_WORDS, raw) * 2,
  };

  let best: Lang = "en";
  let bestScore = scores.en ?? 0;
  for (const lang of LANGS) {
    const s = scores[lang] ?? 0;
    if (lang !== "en" && s > bestScore) {
      best = lang;
      bestScore = s;
    }
  }
  return best;
}

/** Accept registered ids and aliases (`en-US`, `pt`, `es-MX`, `fr`, …). Null if missing/empty. */
export function normalizeLang(value: unknown): Lang | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const key = value.trim().toLowerCase().replace(/_/g, "-");
  const found = ALIAS_TO_LANG[key];
  if (found) return found;
  throw new Error(
    `Briefing validation error: "lang" must be one of ${LANGS.join(", ")} (got ${JSON.stringify(value)}).`,
  );
}

export function defaultVoiceFor(lang: Lang): string {
  return REGISTRY[lang].voices[0]!;
}

export function voicesFor(lang: Lang): string[] {
  return [...REGISTRY[lang].voices];
}

export function t(lang: Lang): I18nStrings {
  return REGISTRY[lang]?.ui ?? REGISTRY.en.ui;
}

export function captionRulesFor(lang: Lang): CaptionRules {
  return (REGISTRY[lang] ?? REGISTRY.en).captions;
}

export function fontStackFor(lang: Lang): string {
  return captionRulesFor(lang).fonts;
}

export function isRtl(lang: Lang): boolean {
  return captionRulesFor(lang).direction === "rtl";
}

/** Split a string into caption units (space tokens, or CJK graphemes). */
export function splitCaptionUnits(text: string, lang: Lang): string[] {
  const rules = captionRulesFor(lang);
  const raw = (text ?? "").normalize("NFC");
  if (rules.split === "cjk") {
    const chars = [...raw].filter((ch) => !/\s/u.test(ch));
    return chars;
  }
  const parts = raw.split(/\s+/u).filter(Boolean);
  if (parts.length === 0 && raw.trim()) return [raw.trim()];
  return parts;
}

export function estimateUnitWidth(text: string, lang: Lang, fontSize: number): number {
  const rules = captionRulesFor(lang);
  const pad = Math.ceil(fontSize * 0.22) * 2;
  const stroke = 5 * 2;
  const glyphs = rules.split === "cjk" ? [...text].length : text.length;
  return glyphs * fontSize * rules.glyphEm + pad + stroke;
}

/** Group CJK characters into caption-sized chunks; Latin/Arabic stay word-based. */
export function groupCaptionUnits(units: string[], lang: Lang): string[][] {
  const size = captionRulesFor(lang).groupSize;
  if (size <= 1) return units.map((u) => [u]);
  const split = captionRulesFor(lang).split;
  if (split !== "cjk") {
    const lines: string[][] = [];
    for (let i = 0; i < units.length; i += size) lines.push(units.slice(i, i + size));
    return lines;
  }
  const lines: string[][] = [];
  for (let i = 0; i < units.length; i += size) {
    lines.push([units.slice(i, i + size).join("")]);
  }
  return lines;
}

export function countNarrationUnits(text: string, lang: Lang): number {
  return splitCaptionUnits(text, lang).length;
}

export function isSupportedLang(value: string): value is Lang {
  return (LANGS as readonly string[]).includes(value);
}

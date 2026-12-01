import fs from "node:fs";
import path from "node:path";
import { Briefing, validateBriefing } from "../schema";
import { registerMiner, TrendItem, TrendMiner } from "./index";

export class ManualMiner implements TrendMiner {
  name = "manual";
  private readonly filePath: string;

  constructor(filePath = path.resolve("examples/trends.json")) {
    this.filePath = filePath;
  }

  async harvest(opts?: { limit?: number }): Promise<TrendItem[]> {
    const raw = JSON.parse(fs.readFileSync(this.filePath, "utf-8")) as TrendItem[];
    return opts?.limit ? raw.slice(0, opts.limit) : raw;
  }

  async toBriefing(item: TrendItem): Promise<Briefing> {
    const slug = item.id.replace(/[^a-zA-Z0-9_-]/g, "-");
    return validateBriefing({
      id: `trend-${slug}`,
      title: item.title,
      series: "YOU DECIDE — Trend Edition",
      language: "en",
      voice: "en-US-AndrewNeural",
      hook: `STOP scrolling... ${item.title} just changed everything.`,
      caption: `${item.title} #youdecide #storytime`,
      scenes: [
        {
          id: "opening",
          env: "bedroom",
          at_word: "STOP",
          occurrence: 1,
          action: "idle",
          narration:
            item.transcript ??
            "At midnight the phone lit up with a message nobody expected. The whole block went silent when the siren started.",
        },
        {
          id: "street",
          env: "street",
          at_word: "midnight",
          occurrence: 1,
          action: "walk",
          rain: true,
          narration:
            "Stepping outside into the cold rain, every streetlight flickered except one at the corner. Someone was waiting under the glow with an envelope.",
        },
      ],
      choice: {
        question: "WHAT WOULD YOU DO?",
        a: "Open the envelope right there",
        b: "Walk away and lock the door",
        at_word: "Option",
      },
      impacts: [],
      impacts_at_words: ["flickered"],
    });
  }
}

registerMiner(new ManualMiner());

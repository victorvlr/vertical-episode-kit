import { Briefing } from "../schema";
import { registerMiner, TrendItem, TrendMiner } from "./index";

/**
 * Stub TikTok TrendMiner.
 *
 * Future integration hook:
 *   1. Use `yt-dlp --dump-json` on a curated list of public URLs to gather metadata & audio.
 *   2. Run local `faster-whisper` on the downloaded audio to populate `TrendItem.transcript`.
 *   3. Map the transcript into a validated `Briefing` via `toBriefing()`.
 *
 * This repo does NOT scrape live TikTok. Throws unless a local fixture is passed.
 */
export class StubTikTokMiner implements TrendMiner {
  name = "stub-tiktok";
  private readonly fixture?: TrendItem[];

  constructor(fixture?: TrendItem[]) {
    this.fixture = fixture;
  }

  async harvest(opts?: { limit?: number }): Promise<TrendItem[]> {
    if (!this.fixture) {
      throw new Error(
        "stub-tiktok miner is not implemented for live network scraping. Pass a local fixture or hook yt-dlp + faster-whisper."
      );
    }
    return opts?.limit ? this.fixture.slice(0, opts.limit) : this.fixture;
  }

  async toBriefing(_item: TrendItem): Promise<Briefing> {
    throw new Error(
      "stub-tiktok toBriefing() is not implemented. Wire a local transcript-to-briefing mapper."
    );
  }
}

registerMiner(new StubTikTokMiner());

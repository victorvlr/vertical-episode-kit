import { Briefing } from "../schema";

export interface TrendItem {
  id: string;
  source: string;
  title: string;
  url?: string;
  stats?: Record<string, number>;
  transcript?: string;
  notes?: string;
}

export interface TrendMiner {
  name: string;
  harvest(opts?: { limit?: number }): Promise<TrendItem[]>;
  toBriefing(item: TrendItem): Promise<Briefing>;
}

const registry = new Map<string, TrendMiner>();

export function registerMiner(miner: TrendMiner): void {
  registry.set(miner.name, miner);
}

export function getMiner(name: string): TrendMiner {
  const miner = registry.get(name);
  if (!miner) {
    throw new Error(
      `TrendMiner "${name}" not found. Registered miners: ${listMiners().join(", ") || "(none)"}`
    );
  }
  return miner;
}

export function listMiners(): string[] {
  return Array.from(registry.keys());
}

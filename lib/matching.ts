export type TradeRate = {
  trade: string;
  hourly_rate: number;
};

export type WorkerOption = {
  id: string;
  full_name: string;
  trade: string;
  service_area: string;
  hourly_rate: number;
  years_experience: number;
  languages?: string;
  avatar_url?: string;
  bio: string;
  is_verified: boolean;
  average_rating?: number;
  review_count?: number;
  trade_rates?: TradeRate[];
};

export type MatchMode = "auto_select" | "search_workers" | "bidding";

export function getWorkerRateForTrade(worker: WorkerOption, targetTrade: string): number {
  if (Array.isArray(worker.trade_rates) && worker.trade_rates.length > 0) {
    const match = worker.trade_rates.find(
      (tr) => tr.trade.toLowerCase() === targetTrade.toLowerCase()
    );
    if (match) return Number(match.hourly_rate) || worker.hourly_rate;
  }
  return worker.hourly_rate;
}

export function workerOffersTrade(worker: WorkerOption, targetTrade: string): boolean {
  if (Array.isArray(worker.trade_rates) && worker.trade_rates.length > 0) {
    return worker.trade_rates.some(
      (tr) => tr.trade.toLowerCase() === targetTrade.toLowerCase()
    );
  }
  return (worker.trade || "").toLowerCase() === targetTrade.toLowerCase();
}

export function pickAutoSelectWorker(
  workers: WorkerOption[],
  trade: string,
  priority: string
): WorkerOption | null {
  const tradeMatches = workers.filter((w) => workerOffersTrade(w, trade));
  const pool = tradeMatches.length > 0 ? tradeMatches : workers;
  if (pool.length === 0) return null;

  const sorted = [...pool].sort((a, b) => {
    if (priority === "lowest_rate") {
      return getWorkerRateForTrade(a, trade) - getWorkerRateForTrade(b, trade);
    }
    if (priority === "verified_first") {
      if (a.is_verified !== b.is_verified) return a.is_verified ? -1 : 1;
      return (b.years_experience || 0) - (a.years_experience || 0);
    }
    return (b.years_experience || 0) - (a.years_experience || 0);
  });

  return sorted[0];
}

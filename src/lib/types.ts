export interface Draw {
  drawOrder: number;
  ticket: number;
  createdAt: string;
}

export interface LotteryState {
  participants: number[];
  draws: Draw[];
  eventName: string;
  logoVersion: number | null;
  serverTime: string;
}

export interface DrawResponse {
  draw: Draw;
  /** Tickets that were eligible for this draw (used for the rolling animation). */
  pool: number[];
}

export interface ApiError {
  error: string;
}

import type {
  ErrorResponse,
  LeaderboardResponse,
  PrintRequest,
  PrintResponse,
  PuzzleResponse,
  ShareResponse,
  SolveRequest,
  SolveResponse,
} from '../../shared/api';

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const isError = (v: unknown): v is ErrorResponse =>
  typeof v === 'object' && v !== null && 'type' in v && v.type === 'error';

const call = async <T>(path: string, body?: unknown): Promise<T> => {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? null : JSON.stringify(body),
  });
  // The server owns these response shapes; see src/shared/api.ts.
  const data: T | ErrorResponse | null = await res.json().catch(() => null);
  if (data === null || !res.ok || isError(data)) {
    throw new ApiError(isError(data) ? data.message : `Request failed (${res.status})`, res.status);
  }
  return data;
};

export const fetchPuzzle = () => call<PuzzleResponse>('/api/puzzle');
export const submitSolve = (req: SolveRequest) => call<SolveResponse>('/api/solve', req);
export const fetchLeaderboard = () => call<LeaderboardResponse>('/api/leaderboard');
export const shareResult = () => call<ShareResponse>('/api/share', {});
export const subscribe = () => call<{ type: 'subscribe'; ok: true }>('/api/subscribe', {});
export const publishPrint = (req: PrintRequest) => call<PrintResponse>('/api/print', req);

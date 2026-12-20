// 📄 Назначение: Единая точка входа к API игры; Путь: /ui/src/api/api.ts

// База и префикс задаются через Vite env (во время сборки)
const API_BASE =
  (import.meta as any).env?.VITE_API_BASE_URL?.replace(/\/+$/, '') || ''; // напр. "https://api.example.com" или ""
const API_PREFIX =
  (import.meta as any).env?.VITE_API_PREFIX ?? '/api'; // по умолчанию ходим через nginx/vite-прокси

const u = (path: string) => `${API_BASE}${API_PREFIX}${path}`;

export type MoveDirection = 'left' | 'right';
export type MoveDto = { figureId: string; direction: MoveDirection; steps: number; preview: boolean };

export type Bonus = 'coherent' | 'concise' | 'long' | 'cascade' | 'streak' | 'multi';
export type BurnedRow = { id: string; y: number; cascade: number; phrase: string; reaction: string; score: number; bonuses: Bonus[] };
export type Milestone = { kind: 'level' | 'cascade'; value: number };

export type MoveCommitResponse = {
  success: boolean;
  reason?: string;
  performedSteps: number;
  rowsBurned: number;
  cascades: number;
  scoreGained: number;
  score: number;
  burned: BurnedRow[];
  layerRaised: boolean;
  milestone: Milestone | null;
  totalFigures: number;
  gameOver: boolean;
};

export type Figure = {
  id: string;
  word: string;
  headCoord: string;
  blockCoords: string[];
  isFixed: boolean;
  partOfSpeech?: string | null;
};

export type BroadcastItem = {
  id: string; phrase: string; reaction: string; sourceRow: number; wasWinMoment: boolean;
  sentAt: string; score: number; isSavedByUser: boolean; bonuses: Bonus[];
};

export type SessionState = {
  id: string;
  startedAt: string;
  endedAt: string | null;
  score: number;
  locale: string;
  turnNumber: number;
  turnsUntilLayer: number;
  layerInterval: number;
  level: number;
  headlines: number;
  streak: number;
  streakMultiplier: number;
  hintsLeft: number;
  nextLayer: { x: number; word: string }[];
  figures: Figure[];
  broadcast: BroadcastItem[];
};

export type HintResponse = { found: boolean; figureId?: string; direction?: MoveDirection; steps?: number; rowsBurned?: number; hintsLeft: number };

export class ApiError extends Error { constructor(public status: number, message: string) { super(message) } }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(u(path), init);
  if (!r.ok) {
    let detail = '';
    try { detail = await r.text() } catch { /* нет тела */ }
    throw new ApiError(r.status, `HTTP ${r.status}${detail ? ` — ${detail}` : ''}`);
  }
  return r.json() as Promise<T>;
}
const post = (body?: unknown): RequestInit => body === undefined
  ? { method: 'POST' }
  : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };

export const api = {
  createSession: (locale?: string) =>
    call<{ sessionId: string; locale: string; startTime: string }>(`/game/session${locale ? `?locale=${encodeURIComponent(locale.slice(0, 2))}` : ''}`, post()),
  getSession: (sessionId: string) => call<SessionState>(`/game/session/${sessionId}`),
  move: (sessionId: string, dto: MoveDto) => call<MoveCommitResponse>(`/game/session/${sessionId}/move`, post(dto)),
  hint: (sessionId: string) => call<HintResponse>(`/game/session/${sessionId}/hint`, post()),
  saveHeadline: (sessionId: string, lineId: string, saved: boolean) =>
    call<{ id: string; isSavedByUser: boolean }>(`/game/session/${sessionId}/headlines/${lineId}/save?saved=${saved}`, post()),
  end: (sessionId: string) => call<{ ok: boolean; score: number }>(`/game/session/${sessionId}/end`, post()),
};

export default api;

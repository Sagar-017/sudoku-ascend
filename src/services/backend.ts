// Online stats and leaderboard.
//
// Works out of the box in "offline" mode (everything is stored on the phone).
// To go online, create a free Supabase project, run supabase/schema.sql, and set
//   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
//   EXPO_PUBLIC_SUPABASE_ANON_KEY=...
// in a .env file. No code change needed.

const URL_ = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isOnline = () => !!URL_ && !!KEY;

const headers = (extra: Record<string, string> = {}) => ({
  apikey: KEY,
  Authorization: `Bearer ${KEY}`,
  'Content-Type': 'application/json',
  ...extra,
});

async function call(path: string, init: RequestInit = {}): Promise<Response | null> {
  if (!isOnline()) return null;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const res = await fetch(`${URL_}/rest/v1/${path}`, { ...init, signal: ctrl.signal });
    clearTimeout(t);
    return res.ok ? res : null;
  } catch {
    return null; // offline or blocked: the game keeps working
  }
}

export interface LeaderRow {
  player_id: string;
  name: string;
  points: number;
  solved: number;
}

/** Report a solve. Upserts so a replay only improves the player's row. */
export async function reportSolve(p: {
  playerId: string;
  name: string;
  puzzleKey: string;
  seconds: number;
  points: number;
  totalPoints: number;
  totalSolved: number;
}) {
  await syncPlayer(p.playerId, p.name, p.totalPoints, p.totalSolved); // player row must exist first
  await call('solves?on_conflict=puzzle_key,player_id', {
    method: 'POST',
    headers: headers({ Prefer: 'resolution=merge-duplicates' }),
    body: JSON.stringify({ puzzle_key: p.puzzleKey, player_id: p.playerId, seconds: p.seconds, points: p.points }),
  });
}

export async function syncPlayer(playerId: string, name: string, points: number, solved: number) {
  await call('players?on_conflict=player_id', {
    method: 'POST',
    headers: headers({ Prefer: 'resolution=merge-duplicates' }),
    body: JSON.stringify({ player_id: playerId, name: name || 'Player', points, solved }),
  });
}

/** How many different players have solved this puzzle. null when offline. */
export async function solvedByCount(puzzleKey: string): Promise<number | null> {
  const res = await call(`solves?puzzle_key=eq.${encodeURIComponent(puzzleKey)}&select=player_id`, {
    method: 'HEAD',
    headers: headers({ Prefer: 'count=exact', Range: '0-0' }),
  });
  const range = res?.headers.get('content-range'); // e.g. "0-0/42" or "*/0"
  if (!range) return null;
  const n = Number(range.split('/')[1]);
  return Number.isFinite(n) ? n : null;
}

export async function leaderboard(limit = 50): Promise<LeaderRow[] | null> {
  const res = await call(`players?select=player_id,name,points,solved&order=points.desc&limit=${limit}`, {
    headers: headers(),
  });
  return res ? ((await res.json()) as LeaderRow[]) : null;
}

/** 1-based global position of a player, or null when offline. */
export async function myPosition(points: number): Promise<number | null> {
  const res = await call(`players?points=gt.${points}&select=player_id`, {
    method: 'HEAD',
    headers: headers({ Prefer: 'count=exact', Range: '0-0' }),
  });
  const range = res?.headers.get('content-range');
  if (!range) return null;
  const n = Number(range.split('/')[1]);
  return Number.isFinite(n) ? n + 1 : null;
}

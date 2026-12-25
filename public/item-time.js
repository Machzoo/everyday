// 접속 1시간마다 아이템 1개를 준다고 보고 있어야 할 개수를 계산합니다.
export const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const KOREA = 9 * HOUR;

// run = { count, startedAt, sessions: [{ at, anchor, end }] }
// at: 접속(또는 재접속)한 시각, anchor: 1시간을 세기 시작한 시각, end: 접속이 끊긴 시각(접속 중이면 null)

/** 접속 시각이 한 시간 넘게 전이면 그동안 받은 것은 이미 count에 있으므로 남은 분만 이어서 셉니다. */
export function startRun(count, connectedAt, now) {
  const at = now - ((now - connectedAt) % HOUR);
  return { count, startedAt: now, sessions: [{ at, anchor: at, end: null }] };
}

export const current = (run) => run.sessions.at(-1);

export function earned(session, now) {
  return Math.max(0, Math.floor(((session.end ?? now) - session.anchor) / HOUR));
}

export function expected(run, now) {
  return run.sessions.reduce((sum, session) => sum + earned(session, now), run.count);
}

export function nextItemAt(run, now) {
  const session = current(run);
  if (session.end !== null) return null;
  return session.anchor + (earned(session, now) + 1) * HOUR;
}

function replaceCurrent(run, changes) {
  return { ...run, sessions: [...run.sessions.slice(0, -1), { ...current(run), ...changes }] };
}

export function disconnect(run, now) {
  return current(run).end === null ? replaceCurrent(run, { end: now }) : run;
}

/** 받은 개수는 그대로 두고, 채우지 못한 시간은 버리고 지금부터 다시 셉니다. */
export function reconnect(run, now) {
  const stopped = disconnect(run, now);
  return { ...stopped, sessions: [...stopped.sessions, { at: now, anchor: now, end: null }] };
}

/** 방금 아이템을 받은 시각에 맞춥니다. 예정보다 늦거나 빨라도 가장 가까운 순번으로 보고, 적어도 1개는 받은 것으로 셉니다. */
export function alignToItem(run, now) {
  const { anchor } = current(run);
  const order = Math.max(1, Math.round((now - anchor) / HOUR));
  return replaceCurrent(run, { anchor: now - order * HOUR });
}

/** 세기 시작한 시각을 옮깁니다. 옮길 수 없는 시각이면 null입니다. */
export function shift(run, ms, now) {
  const { at, anchor } = current(run);
  const moved = anchor + ms;
  if (moved > now) return null;
  const previous = run.sessions.at(-2);
  // 시작 전에 받은 아이템은 count에 이미 들어 있습니다.
  if (!previous) {
    if (ms < 0 && moved <= run.startedAt - HOUR) return null;
    return replaceCurrent(run, { at: moved, anchor: moved });
  }
  // 받은 시각에 맞춘 뒤에는 재접속 시각과 따로 움직입니다.
  if (at !== anchor) return replaceCurrent(run, { anchor: moved });
  if (moved < previous.at) return null;
  const changed = replaceCurrent(run, { at: moved, anchor: moved });
  // 끊긴 시각보다 앞으로 옮기면 앞 접속도 그때 끝난 것으로 봅니다. 바로 재접속한 경우에는 함께 움직입니다.
  if (previous.end === at || previous.end > moved) {
    changed.sessions[changed.sessions.length - 2] = { ...previous, end: moved };
  }
  return changed;
}

/** "14:05"를 지금 이전의 가장 가까운 한국 시각으로 바꿉니다. */
export function recentTime(text, now) {
  const match = /^(\d{2}):(\d{2})/.exec(text);
  if (!match) return null;
  const midnight = Math.floor((now + KOREA) / DAY) * DAY - KOREA;
  const time = midnight + (Number(match[1]) * 60 + Number(match[2])) * 60 * 1000;
  return time > now ? time - DAY : time;
}

export function parseCount(text) {
  const digits = text.replace(/\D/g, "").slice(0, 9);
  return digits === "" ? null : Number(digits);
}

export function formatSpan(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return parts.map((part) => String(part).padStart(2, "0")).join(":");
}

export function isRun(run) {
  return (
    Number.isSafeInteger(run?.count) &&
    Number.isFinite(run.startedAt) &&
    Array.isArray(run.sessions) &&
    run.sessions.length > 0 &&
    run.sessions.every(
      (session) =>
        Number.isFinite(session?.at) &&
        Number.isFinite(session.anchor) &&
        (session.end === null || Number.isFinite(session.end)),
    )
  );
}

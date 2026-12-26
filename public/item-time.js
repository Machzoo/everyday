// 접속 55분마다 아이템 1개를 준다고 보고 있어야 할 개수를 계산합니다.
// 재접속하면 55분이 이어지는지 처음부터인지 확실하지 않아 두 가지로 계산합니다.
// 2026-12-26에 두 캐릭터의 기록으로 확인한 주기입니다. 처음에는 1시간으로 알고 있었습니다.
export const CYCLE_MINUTES = 55;
export const CYCLE = CYCLE_MINUTES * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const KOREA = 9 * HOUR;

// run = {
//   count, startedAt,
//   start: 55분이 언제 시작됐는지 "unknown"(모름), "typed"(접속 시각을 적음)
//   sessions: [{ at, anchor, end }] at: 접속한 시각, anchor: 55분을 세기 시작한 시각, end: 끊긴 시각(접속 중이면 null)
//   checks: [{ at, actual }] 게임을 본 시각과 그때의 실제 개수
//   log: [{ at, text }] 누른 순서
// }

/** 접속 시각이 한 주기(55분) 넘게 전이면 그동안 받은 것은 이미 count에 있으므로 남은 분만 이어서 셉니다. 모르면 null을 넣습니다. */
export function startRun(count, connectedAt, now) {
  const at = connectedAt === null ? now : now - ((now - connectedAt) % CYCLE);
  return {
    count,
    startedAt: now,
    start: connectedAt === null ? "unknown" : "typed",
    sessions: [{ at, anchor: at, end: null }],
    checks: [],
    log: [],
  };
}

export const current = (run) => run.sessions.at(-1);

/**
 * time까지의 계산. 시작할 때 55분 중 이미 지난 시간(passed)이 0이면 low개이고,
 * passed가 turn 이상이면 그 사이에 한 개를 더 받은 것이 됩니다.
 */
function tally(run, carries, time) {
  const [first, ...rest] = run.sessions
    .filter(({ at }, index) => index === 0 || at <= time)
    .map(({ anchor, end }) => Math.min(end ?? time, time) - anchor);
  const progress = carries ? rest.reduce((sum, span) => sum + span, first) : first;
  const later = carries ? 0 : rest.reduce((sum, span) => sum + Math.floor(span / CYCLE), 0);
  return {
    low: run.count + later + Math.floor(progress / CYCLE),
    turn: CYCLE - (progress % CYCLE),
    // 처음부터 다시 센다면 다음 아이템은 마지막 접속 시각으로만 정해집니다.
    lastSpan: !carries && rest.length > 0 ? rest.at(-1) : null,
  };
}

// passed는 from 이상 to 미만입니다. low개와 high개가 다르면 어느 쪽인지 아직 모릅니다.
function range({ low, turn }, { from, to }) {
  return { low: from >= turn ? low + 1 : low, high: to > turn ? low + 1 : low };
}

/**
 * 있어야 할 개수(low~high), 다음 아이템 시각(next), 적은 개수마다 맞는지(checks)를 계산합니다.
 * carries: 재접속해도 55분이 이어진다고 볼지. 접속이 끊긴 동안은 어느 쪽도 세지 않습니다.
 * 적은 개수가 가능한 범위 안이면 passed를 좁히고, 규칙에 맞지 않으면 억지로 맞추지 않고 표시만 합니다.
 */
export function forecast(run, carries, now) {
  const passed = { from: 0, to: run.start === "unknown" ? CYCLE : 1 };
  const checks = run.checks.map(({ at, actual }) => {
    const counted = tally(run, carries, at);
    const { low, high } = range(counted, passed);
    const fits = low <= actual && actual <= high;
    if (fits && low < high) {
      if (actual === low) passed.to = counted.turn;
      else passed.from = counted.turn;
    }
    return { low, high, fits };
  });

  const counted = tally(run, carries, now);
  const { low, high } = range(counted, passed);
  let next = null;
  if (current(run).end === null) {
    if (counted.lastSpan !== null) {
      const at = now + CYCLE - (counted.lastSpan % CYCLE);
      next = { from: at, to: at };
    } else if (low === high) {
      const at = now + counted.turn + (low - counted.low) * CYCLE;
      next = { from: at - (passed.to - 1), to: at - passed.from };
    }
  }
  return { low, high, next, passed, checks };
}

function replaceCurrent(run, changes) {
  return { ...run, sessions: [...run.sessions.slice(0, -1), { ...current(run), ...changes }] };
}

export function disconnect(run, now) {
  return current(run).end === null ? replaceCurrent(run, { end: now }) : run;
}

/** 재접속한 시각만 적어 둡니다. 55분이 이어지는지는 forecast가 두 가지로 계산합니다. */
export function reconnect(run, now) {
  const stopped = disconnect(run, now);
  return { ...stopped, sessions: [...stopped.sessions, { at: now, anchor: now, end: null }] };
}

/** 잘못 누른 재접속을 지웁니다. 재접속하지 않은 것이므로 앞 접속이 끊기지 않고 이어진 것으로 봅니다. */
export function removeReconnect(run, index) {
  const sessions = run.sessions.filter((_, position) => position !== index);
  sessions[index - 1] = { ...sessions[index - 1], end: run.sessions[index].end };
  return { ...run, sessions };
}

export function removeCheck(run, index) {
  return { ...run, checks: run.checks.filter((_, position) => position !== index) };
}

export const canShift = (run) =>
  current(run).end === null && (run.sessions.length > 1 || run.start !== "unknown");

/** 이번에 접속한 시각을 옮깁니다. 옮길 수 없는 시각이면 null입니다. */
export function shift(run, ms, now) {
  if (!canShift(run)) return null;
  const { at, anchor } = current(run);
  const moved = anchor + ms;
  if (moved > now) return null;
  const changed = replaceCurrent(run, { at: moved, anchor: moved });
  const previous = run.sessions.at(-2);
  if (!previous) {
    // 시작 전에 받은 아이템은 count에 이미 들어 있습니다.
    return ms < 0 && moved <= run.startedAt - CYCLE ? null : changed;
  }
  if (moved < previous.at) return null;
  // 끊긴 시각보다 앞으로 옮기면 앞 접속도 그때 끝난 것으로 봅니다. 바로 재접속한 경우에는 함께 움직입니다.
  if (previous.end === at || previous.end > moved) {
    changed.sessions[changed.sessions.length - 2] = { ...previous, end: moved };
  }
  return changed;
}

export function recordCheck(run, actual, now) {
  return { ...run, checks: [...run.checks, { at: now, actual }] };
}

export const formatRange = ({ low, high }) => (low === high ? `${low}개` : `${low}~${high}개`);

/** 적은 개수마다 두 계산과 맞는지 설명합니다. */
export function reviewChecks(run, now) {
  const carried = forecast(run, true, now).checks;
  const restarted = forecast(run, false, now).checks;
  return run.checks.map(({ at, actual }, index) => {
    const [a, b] = [carried[index], restarted[index]];
    const reconnected = run.sessions.slice(1).some((session) => session.at <= at);
    return { at, actual, carried: a, restarted: b, result: describe(actual, a, b, reconnected) };
  });
}

function describe(actual, carried, restarted, reconnected) {
  const gap = ({ low, high }) =>
    actual < low ? `${low - actual}개 적음` : `${actual - high}개 많음`;
  if (!reconnected) return carried.fits ? "예상과 맞음" : `예상보다 ${gap(carried)}`;
  if (carried.fits && restarted.fits) return "둘 다 맞음";
  if (carried.fits) return "시간이 이어지는 쪽과 맞음";
  if (restarted.fits) return "시간이 처음부터인 쪽과 맞음";
  return `둘 다 안 맞음 (이어지면 ${gap(carried)}, 처음부터면 ${gap(restarted)})`;
}

export function addLog(run, text, now) {
  return { ...run, log: [...run.log, { at: now, text }] };
}

/**
 * 처음 버전에서 저장한 기록을 지금 형식으로 바꿉니다.
 * 그때는 "방금 받음"을 누르면 anchor만 옮겼습니다. 누른 시각은 정확하지 않으므로 시작한 분을 모르는 것으로 봅니다.
 */
export function upgradeRun(run) {
  if (run.start) return run;
  const [first, ...rest] = run.sessions;
  const typed = first.anchor === first.at && first.at !== run.startedAt;
  const anchor = typed ? first.at : run.startedAt;
  return {
    ...run,
    start: typed ? "typed" : "unknown",
    sessions: [{ ...first, anchor }, ...rest.map((session) => ({ ...session, anchor: session.at }))],
    checks: [],
    log: [],
  };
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

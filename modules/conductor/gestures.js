// Input coordinates are physical positions in the pad, normalised from 0 to 1.
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const center = { x: 0.5, y: 0.5 };
const fullTurn = Math.PI * 2;
import { initialIntent } from './ensemble.js';
export { initialIntent };

export function intentPoint(intent) {
  return { x: 0.5 + 0.42 * intent.color, y: 0.88 - 0.76 * intent.energy };
}

export function createGestures(seed = initialIntent) {
  const touches = new Map();
  let intent = { ...seed },
    shift = { x: 0, y: 0 };
  let initialGap = 0,
    initialSpread = 0;
  let previous = null,
    turn = 0,
    travelled = 0,
    sectors = new Set(),
    lastOrbit = -Infinity;
  let contaminated = false;

  function anchor() {
    const points = [...touches.values()];
    return points.length === 2
      ? { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }
      : points[0];
  }
  function align() {
    const p = anchor(),
      mapped = intentPoint(intent);
    shift = { x: mapped.x - p.x, y: mapped.y - p.y };
  }
  function resetPath(p = null) {
    previous = p;
    turn = 0;
    travelled = 0;
    sectors = new Set();
  }
  function countOrbit(p, now) {
    const r = distance(p, center);
    if (r < 0.23 || r > 0.54) {
      resetPath();
      return false;
    }
    const angle = Math.atan2(p.y - 0.5, p.x - 0.5);
    const pos = { ...p, angle };
    if (!previous) {
      resetPath(pos);
      return false;
    }
    const segment = distance(p, previous);
    if (segment < 0.004) return false;
    const delta = Math.atan2(Math.sin(angle - previous.angle), Math.cos(angle - previous.angle));
    if (Math.abs(delta) > 0.85 || segment > 0.3) {
      resetPath(pos);
      return false;
    }
    previous = pos;
    turn += delta;
    travelled += Math.abs(delta);
    sectors.add(Math.floor((((angle + fullTurn) % fullTurn) * 12) / fullTurn));
    // Require a near-complete orbit through every quadrant with limited backtracking.
    if (
      Math.abs(turn) >= fullTurn * 0.93 &&
      sectors.size >= 10 &&
      Math.abs(turn) >= travelled * 0.8 &&
      now - lastOrbit > 450
    ) {
      const remainder = turn - Math.sign(turn) * fullTurn;
      resetPath(pos);
      turn = remainder;
      lastOrbit = now;
      return true;
    }
    return false;
  }
  function update() {
    const p = anchor();
    intent = {
      energy: clamp((0.88 - p.y - shift.y) / 0.76, 0, 1),
      color: clamp((p.x + shift.x - 0.5) / 0.42, -1, 1),
      spread: intent.spread,
      held: true,
    };
    if (touches.size === 2) {
      const [a, b] = touches.values();
      intent.spread = clamp(initialSpread + (distance(a, b) - initialGap) / 0.62, 0, 1);
    }
  }
  return {
    get intent() {
      return { ...intent };
    },
    get points() {
      return Array.from(touches.values(), (p) => ({ ...p }));
    },
    has: (id) => touches.has(id),
    set(values) {
      if (!touches.size) intent = { ...intent, ...values, held: false };
    },
    down(id, p, now) {
      if (touches.has(id) || touches.size === 2 || distance(p, center) > 0.505) return false;
      touches.set(id, p);
      if (touches.size === 1) {
        contaminated = false;
        shift = { x: 0, y: 0 };
        resetPath();
        lastOrbit = -Infinity;
        countOrbit(p, now);
      } else {
        resetPath();
        align();
        const [a, b] = touches.values();
        initialGap = distance(a, b);
        initialSpread = intent.spread;
      }
      update();
      return true;
    },
    move(id, p, now) {
      if (!touches.has(id)) return false;
      touches.set(id, p);
      update();
      return touches.size === 1 && countOrbit(p, now);
    },
    up(id, cancel = false) {
      if (!touches.delete(id)) return false;
      contaminated ||= cancel;
      resetPath();
      if (touches.size) {
        align();
        return false;
      }
      intent = { ...intent, held: false };
      return !contaminated;
    },
    cancel() {
      touches.clear();
      resetPath();
      contaminated = true;
      intent = { ...intent, held: false };
    },
  };
}

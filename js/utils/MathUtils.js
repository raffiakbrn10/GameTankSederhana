export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function distance(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function angleBetween(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

/** Fisher-Yates; mengacak array di tempat dan mengembalikannya. */
export function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

/** Normalisasi sudut ke rentang (-PI, PI]. */
export function normalizeAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** Selisih sudut terpendek dari `from` ke `to` (bertanda, radian). */
export function angleDifference(from, to) {
  return normalizeAngle(to - from);
}

/** Memutar `current` menuju `target` dengan batas `maxDelta` radian. */
export function rotateTowards(current, target, maxDelta) {
  const diff = angleDifference(current, target);
  if (Math.abs(diff) <= maxDelta) return normalizeAngle(target);
  return normalizeAngle(current + Math.sign(diff) * maxDelta);
}
/** Detik -> "mm:ss". */
export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

/** PRNG ber-seed (mulberry32): seed yang sama selalu menghasilkan urutan angka yang sama. */
export function createSeededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
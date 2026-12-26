import { clamp } from "./MathUtils.js";

/* Geometri murni: hanya mendeteksi dan menghitung. Koreksi posisi ada di CollisionSystem. */

/** Lingkaran vs lingkaran: { x, y, radius } masing-masing. */
export function circleIntersectsCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sum = a.radius + b.radius;
  return dx * dx + dy * dy < sum * sum;
}

/**
 * Kontak lingkaran a dan b. Null jika tidak bersentuh, atau { nx, ny, depth }
 * dengan normal mengarah dari a ke b dan depth = kedalaman tembus.
 */
export function circleCircleContact(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const sum = a.radius + b.radius;
  const distSq = dx * dx + dy * dy;
  if (distSq >= sum * sum) return null;

  const dist = Math.sqrt(distSq);
  if (dist < 1e-6) return { nx: 1, ny: 0, depth: sum };
  return { nx: dx / dist, ny: dy / dist, depth: sum - dist };
}

/** Lingkaran vs persegi panjang (hanya deteksi). rect: { x, y, width, height }. */
export function circleIntersectsRect(cx, cy, radius, rect) {
  const nearestX = clamp(cx, rect.x, rect.x + rect.width);
  const nearestY = clamp(cy, rect.y, rect.y + rect.height);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

/**
 * Kontak lingkaran vs persegi panjang beserta normal permukaan.
 * Null jika tidak bersentuh, atau { nx, ny, depth }: normal mengarah keluar dari
 * persegi, depth = kedalaman tembus.
 */
export function circleRectContact(cx, cy, radius, rect) {
  const nearestX = clamp(cx, rect.x, rect.x + rect.width);
  const nearestY = clamp(cy, rect.y, rect.y + rect.height);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= radius * radius) return null;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    return { nx: dx / dist, ny: dy / dist, depth: radius - dist };
  }

  // Pusat berada di dalam persegi: keluar lewat sisi terdekat.
  const left = cx - rect.x;
  const right = rect.x + rect.width - cx;
  const top = cy - rect.y;
  const bottom = rect.y + rect.height - cy;
  const min = Math.min(left, right, top, bottom);

  if (min === left) return { nx: -1, ny: 0, depth: left + radius };
  if (min === right) return { nx: 1, ny: 0, depth: right + radius };
  if (min === top) return { nx: 0, ny: -1, depth: top + radius };
  return { nx: 0, ny: 1, depth: bottom + radius };
}

/** Apakah ruas garis (x1,y1)-(x2,y2) memotong persegi panjang (metode slab). */
export function segmentIntersectsRect(x1, y1, x2, y2, rect) {
  let tMin = 0;
  let tMax = 1;
  const axes = [
    [x1, x2 - x1, rect.x, rect.x + rect.width],
    [y1, y2 - y1, rect.y, rect.y + rect.height],
  ];

  for (const [p, d, min, max] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (p < min || p > max) return false;
    } else {
      let t1 = (min - p) / d;
      let t2 = (max - p) / d;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) return false;
    }
  }
  return true;
}

/**
 * Prediksi apakah peluru (lintasan lurus) akan melewati `target` { x, y, radius }.
 * Memakai waktu pendekatan terdekat t = (r·v) / |v|².
 * Null jika peluru diam, menjauh, di luar horizon, atau lintasannya meleset.
 * Jika berbahaya: { time, miss, side, dirX, dirY, impactX, impactY }.
 * `side` (+1/-1) menunjukkan sisi lintasan tempat target berada.
 */
export function predictBulletThreat(bullet, target, horizon, margin = 0) {
  const speedSq = bullet.vx * bullet.vx + bullet.vy * bullet.vy;
  if (speedSq < 1e-6) return null;

  const rx = target.x - bullet.x;
  const ry = target.y - bullet.y;
  const time = (rx * bullet.vx + ry * bullet.vy) / speedSq;
  if (time < 0 || time > horizon) return null;

  const impactX = bullet.x + bullet.vx * time;
  const impactY = bullet.y + bullet.vy * time;
  const miss = Math.hypot(target.x - impactX, target.y - impactY);
  if (miss > target.radius + bullet.radius + margin) return null;

  const speed = Math.sqrt(speedSq);
  const cross = bullet.vx * ry - bullet.vy * rx;
  return {
    time,
    miss,
    side: cross >= 0 ? 1 : -1,
    dirX: bullet.vx / speed,
    dirY: bullet.vy / speed,
    impactX,
    impactY,
  };
}

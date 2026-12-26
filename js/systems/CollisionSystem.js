import {
  circleCircleContact,
  circleIntersectsCircle,
  circleRectContact,
} from "../utils/CollisionUtils.js";
import { clamp } from "../utils/MathUtils.js";

/**
 * Satu-satunya tempat deteksi dan koreksi tabrakan:
 * tank vs blok/dinding, tank vs tank, peluru vs tank, peluru vs blok/dinding (ricochet).
 * Damage TIDAK dihitung di sini: tabrakan peluru-tank dilaporkan lewat onTankHit(bullet, tank).
 */
export default class CollisionSystem {
  /** @param {import("./ArenaManager.js").default} arena */
  constructor(arena, { onTankHit } = {}) {
    this.arena = arena;
    this.solids = arena.getSolids();
    this.onTankHit = onTankHit;
    this.tankSolids = arena.obstacles;
  }

  /* ---------- Tank ---------- */

  /** Dinding sudah ditahan oleh clamp ke area bermain, jadi hanya blok yang diuji kontaknya. Mengembalikan true jika posisi berubah. */
  resolveTankStatic(tank) {
    const x0 = tank.x;
    const y0 = tank.y;
    for (const solid of this.tankSolids) {
      const contact = circleRectContact(tank.x, tank.y, tank.radius, solid);
      if (contact) {
        tank.x += contact.nx * contact.depth;
        tank.y += contact.ny * contact.depth;
      }
    }
    const area = this.arena.playArea;
    tank.x = clamp(
      tank.x,
      area.x + tank.radius,
      area.x + area.width - tank.radius,
    );
    tank.y = clamp(
      tank.y,
      area.y + tank.radius,
      area.y + area.height - tank.radius,
    );
    return tank.x !== x0 || tank.y !== y0;
  }

  /** Putaran kedua hanya jika putaran pertama mengubah sesuatu; hasilnya sama dengan selalu dua putaran. */
  resolveTankCollisions(tanks) {
    for (let pass = 0; pass < 2; pass++) {
      let changed = false;
      for (let i = 0; i < tanks.length; i++) {
        const a = tanks[i];
        if (!a.alive) continue;
        for (let j = i + 1; j < tanks.length; j++) {
          const b = tanks[j];
          if (!b.alive) continue;
          const contact = circleCircleContact(a, b);
          if (!contact) continue;
          const half = contact.depth / 2;
          a.x -= contact.nx * half;
          a.y -= contact.ny * half;
          b.x += contact.nx * half;
          b.y += contact.ny * half;
          changed = true;
        }
      }
      for (const tank of tanks)
        if (tank.alive && this.resolveTankStatic(tank)) changed = true;
      if (!changed) return;
    }
  }

  /* ---------- Peluru ---------- */

  /**
   * Sweep tiap peluru dari posisi sebelumnya ke posisi sekarang dalam langkah kecil
   * (0,75 x radius peluru), sehingga peluru cepat tidak menembus dinding atau tank.
   */
  resolveProjectileCollisions(bullets, tanks) {
    for (const bullet of bullets) {
      if (bullet.active) this.resolveBullet(bullet, tanks);
    }
  }

  resolveBullet(bullet, tanks) {
    let remaining = Math.hypot(
      bullet.x - bullet.prevX,
      bullet.y - bullet.prevY,
    );
    if (remaining < 1e-6) return;

    bullet.x = bullet.prevX;
    bullet.y = bullet.prevY;
    const stepSize = Math.max(bullet.radius * 0.75, 1.5);

    while (remaining > 1e-6 && bullet.active) {
      const step = Math.min(stepSize, remaining);
      remaining -= step;

      // Arah dibaca ulang tiap langkah agar pantulan langsung berlaku untuk sisa jarak.
      bullet.x += (bullet.vx / bullet.speed) * step;
      bullet.y += (bullet.vy / bullet.speed) * step;

      if (
        bullet.x < 0 ||
        bullet.x > this.arena.width ||
        bullet.y < 0 ||
        bullet.y > this.arena.height
      ) {
        bullet.active = false;
        return;
      }

      if (this.collideTanks(bullet, tanks)) return;
      this.collideSolids(bullet);
    }
  }

  /** Peluru vs tank lawan. Satu peluru hanya mengenai satu kali. */
  collideTanks(bullet, tanks) {
    for (const tank of tanks) {
      if (!tank.alive || tank.id === bullet.ownerId) continue;
      if (!circleIntersectsCircle(bullet, tank)) continue;

      bullet.active = false;
      this.onTankHit?.(bullet, tank);
      return true;
    }
    return false;
  }

  /** Peluru vs dinding/blok: hapus atau pantulkan (V' = V - 2(V·N)N). */
  collideSolids(bullet) {
    for (const solid of this.solids) {
      const contact = circleRectContact(
        bullet.x,
        bullet.y,
        bullet.radius,
        solid,
      );
      if (!contact) continue;

      if (bullet.remainingBounces <= 0) {
        bullet.active = false;
        return;
      }

      const dot = bullet.vx * contact.nx + bullet.vy * contact.ny;
      if (dot < 0) {
        bullet.remainingBounces -= 1;
        bullet.vx -= 2 * dot * contact.nx;
        bullet.vy -= 2 * dot * contact.ny;

        // Kecepatan tetap konsisten setelah pantulan.
        const length = Math.hypot(bullet.vx, bullet.vy) || 1;
        bullet.vx = (bullet.vx / length) * bullet.speed;
        bullet.vy = (bullet.vy / length) * bullet.speed;
      }

      // Dorong keluar dari permukaan agar tidak terjebak dan memantul berulang.
      bullet.x += contact.nx * (contact.depth + 0.5);
      bullet.y += contact.ny * (contact.depth + 0.5);
      return;
    }
  }
}

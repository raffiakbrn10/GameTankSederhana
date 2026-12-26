import { COMBAT_CONFIG, GAME_CONFIG } from "../config.js";
import Bullet from "../entities/Bullet.js";
import ObjectPool from "./ObjectPool.js";

// Pool dipakai bersama antar pertandingan (pertandingan berjalan satu per satu), jadi rematch
// dan simulasi massal memakai ulang objek yang sama tanpa alokasi baru.
const bulletPool = new ObjectPool(() => new Bullet(), {
  reset: (bullet, ...args) => bullet.reset(...args),
  maxSize: COMBAT_CONFIG.maxActiveBullets * 2,
});

/**
 * Mengelola daftar peluru aktif: spawn, gerak, umur, pembuangan, dan render.
 * Tabrakan dan pantulan ditangani CollisionSystem.
 */
export default class ProjectileSystem {
  constructor() {
    this.bullets = [];
    this.pool = bulletPool;
  }

  get count() {
    return this.bullets.length;
  }

  /** Buat peluru dari pool. Jika sudah mencapai batas, peluru TERTUA dibuang dulu. */
  spawn(ownerId, x, y, angle, stats, color) {
    if (this.bullets.length >= COMBAT_CONFIG.maxActiveBullets) {
      const oldest = this.bullets.shift();
      oldest.active = false;
      this.pool.release(oldest);
    }
    const bullet = this.pool.acquire(ownerId, x, y, angle, stats, color);
    this.bullets.push(bullet);
    return bullet;
  }

  clear() {
    for (const bullet of this.bullets) {
      bullet.active = false;
      this.pool.release(bullet);
    }
    this.bullets.length = 0;
  }

  /** Gerakkan peluru satu langkah penuh dan matikan yang umurnya habis. */
  update(deltaTime) {
    const dt = Math.min(deltaTime, GAME_CONFIG.MAX_DELTA_TIME);
    for (const bullet of this.bullets) {
      if (!bullet.active) continue;
      bullet.age += dt;
      if (bullet.age >= bullet.lifetime) {
        bullet.active = false;
        continue;
      }
      bullet.move(dt);
    }
  }

  /** Nonaktifkan semua peluru milik `ownerId` (dipakai saat pemiliknya tereliminasi). */
  removeByOwner(ownerId) {
    for (const bullet of this.bullets) {
      if (bullet.ownerId === ownerId) bullet.active = false;
    }
  }

  /** Buang peluru nonaktif dan kembalikan ke pool. Dipanggil setelah collision. */
  removeInactive() {
    let write = 0;
    for (let read = 0; read < this.bullets.length; read++) {
      const bullet = this.bullets[read];
      if (bullet.active) this.bullets[write++] = bullet;
      else this.pool.release(bullet);
    }
    this.bullets.length = write;
  }

  render(ctx) {
    for (const bullet of this.bullets) bullet.render(ctx);
  }
}

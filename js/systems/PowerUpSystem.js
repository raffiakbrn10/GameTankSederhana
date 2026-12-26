import { GAME_CONFIG, POWERUP_CONFIG } from "../config.js";
import PowerUp from "../entities/PowerUp.js";
import ObjectPool from "./ObjectPool.js";
import { distance } from "../utils/MathUtils.js";

const TYPES = ["shield", "repair", "rapidFire"];

// Pool bersama antar pertandingan (pertandingan berjalan satu per satu).
const powerUpPool = new ObjectPool(() => new PowerUp(), {
  reset: (item, ...args) => item.reset(...args),
  maxSize: 32,
});

/**
 * Kemunculan, umur, dan pengambilan power-up, serta penghitung waktu efek tank.
 * Tidak menghitung damage atau mengubah statistik kelas: efek hanya mengisi tank.effects /
 * memulihkan HP lewat Tank.heal(), dan sisanya dibaca CombatSystem/Tank.
 */
export default class PowerUpSystem {
  /**
   * @param {import("./ArenaManager.js").default} arena
   * @param {{ onSpawn?: Function, onCollect?: Function, onExpire?: Function }} handlers
   */
  constructor(arena, { onSpawn, onCollect, onExpire } = {}) {
    this.arena = arena;
    this.config = POWERUP_CONFIG;
    this.onSpawn = onSpawn;
    this.onCollect = onCollect;
    this.onExpire = onExpire;
    this.pool = powerUpPool;

    this.items = []; // power-up yang sedang ada di arena
    this.spawnTimer = this.config.spawn.firstDelay;
    this.elapsed = 0;
    this.stats = {
      spawned: 0,
      expired: 0,
      collected: { shield: 0, repair: 0, rapidFire: 0 },
    };
  }

  get count() {
    return this.items.length;
  }

  /**
   * @param {object[]} tanks tank hidup (posisi sudah final untuk langkah ini)
   * @param {{x:number,y:number,width:number,height:number}|null} zone Safe Zone aktif, atau null
   * @param {boolean} suddenDeathActive
   */
  update(dt, tanks, zone = null, suddenDeathActive = false) {
    dt = Math.min(dt, GAME_CONFIG.MAX_DELTA_TIME);
    this.elapsed += dt;

    // Efek sementara tank berjalan terus selama tank hidup.
    for (const tank of tanks) if (tank.alive) tank.updateEffects(dt);

    this.updateItems(dt);
    this.updateSpawn(dt, tanks, zone, suddenDeathActive);
    this.collect(tanks);
  }

  updateItems(dt) {
    let write = 0;
    for (let read = 0; read < this.items.length; read++) {
      const item = this.items[read];
      item.age += dt;
      if (item.age >= item.lifetime) {
        item.active = false;
        this.stats.expired++;
        this.onExpire?.(item);
        this.pool.release(item);
        continue;
      }
      this.items[write++] = item;
    }
    this.items.length = write;
  }

  updateSpawn(dt, tanks, zone, suddenDeathActive) {
    const spawn = this.config.spawn;
    if (suddenDeathActive && spawn.stopInSuddenDeath) return;

    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;

    const jitter = 1 + (Math.random() * 2 - 1) * spawn.jitter;
    this.spawnTimer = spawn.interval * jitter;
    if (this.items.length >= spawn.maxActive) return;

    const type = this.pickType(suddenDeathActive);
    if (!type) return;
    const position = this.findPosition(tanks, zone);
    if (!position) {
      this.spawnTimer = 1; // tidak ada tempat yang cocok: coba lagi sebentar lagi
      return;
    }

    const item = this.pool.acquire(
      type,
      position.x,
      position.y,
      spawn.radius,
      spawn.lifetime,
      this.config.types[type].color,
    );
    this.items.push(item);
    this.stats.spawned++;
    this.onSpawn?.(item);
  }

  /**
   * Pilih jenis berdasarkan bobot. Jenis dengan spawnInSuddenDeath: false (Repair) tidak muncul saat
   * Sudden Death aktif, supaya pemulihan HP tidak menunda akhir pertandingan.
   */
  pickType(suddenDeathActive = false) {
    const pool = TYPES.filter(
      (t) =>
        this.config.types[t].weight > 0 &&
        !(
          suddenDeathActive && this.config.types[t].spawnInSuddenDeath === false
        ),
    );
    if (pool.length === 0) return null;
    const total = pool.reduce((sum, t) => sum + this.config.types[t].weight, 0);
    let roll = Math.random() * total;
    for (const t of pool) {
      roll -= this.config.types[t].weight;
      if (roll < 0) return t;
    }
    return pool[pool.length - 1];
  }

  /**
   * Posisi acak yang valid: di dalam arena (atau Safe Zone saat aktif), tidak di blok/dinding,
   * jauh dari tank dan dari power-up lain.
   */
  findPosition(tanks, zone) {
    const s = this.config.spawn;
    const area = this.arena.playArea;
    const region = zone ?? area;
    const inset = s.radius + s.clearance;
    const minX = Math.max(area.x, region.x) + inset;
    const maxX = Math.min(area.x + area.width, region.x + region.width) - inset;
    const minY = Math.max(area.y, region.y) + inset;
    const maxY =
      Math.min(area.y + area.height, region.y + region.height) - inset;
    if (minX >= maxX || minY >= maxY) return null;

    for (let attempt = 0; attempt < s.attempts; attempt++) {
      const x = minX + Math.random() * (maxX - minX);
      const y = minY + Math.random() * (maxY - minY);
      if (!this.arena.isPositionFree(x, y, inset)) continue;
      if (
        tanks.some(
          (t) =>
            t.alive && distance(x, y, t.x, t.y) < s.minTankDistance + t.radius,
        )
      )
        continue;
      if (
        this.items.some((it) => distance(x, y, it.x, it.y) < s.minItemDistance)
      )
        continue;
      return { x, y };
    }
    return null;
  }

  /** Setiap power-up diambil paling banyak satu kali, oleh tank hidup terdekat yang memenuhi syarat. */
  collect(tanks) {
    let write = 0;
    for (let read = 0; read < this.items.length; read++) {
      const item = this.items[read];
      let taker = null;
      let best = Infinity;
      for (const tank of tanks) {
        if (
          !tank.alive ||
          tank.isEliminated ||
          !tank.canCollectPowerUp(item.type)
        )
          continue;
        const d = distance(tank.x, tank.y, item.x, item.y);
        if (d < tank.radius + item.radius && d < best) {
          best = d;
          taker = tank;
        }
      }

      if (!taker) {
        this.items[write++] = item;
        continue;
      }

      item.active = false; // tidak bisa diambil lagi
      this.apply(item.type, taker);
      this.stats.collected[item.type]++;
      this.onCollect?.(item, taker);
      this.pool.release(item);
    }
    this.items.length = write;
  }

  apply(type, tank) {
    const cfg = this.config.types[type];
    if (type === "repair") tank.heal(tank.maxHP * cfg.healFraction);
    else tank.applyEffect(type, cfg.duration);
  }

  render(ctx) {
    for (const item of this.items) item.render(ctx);
  }

  /** Kosongkan arena (akhir pertandingan / rematch). */
  clear() {
    for (const item of this.items) {
      item.active = false;
      this.pool.release(item);
    }
    this.items.length = 0;
  }
}

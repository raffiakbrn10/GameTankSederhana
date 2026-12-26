import { ELIMINATION_CONFIG } from "../config.js";

const TAU = Math.PI * 2;

/**
 * Mengelola eliminasi: mengubah status tank, membuat catatan permanen,
 * dan menjalankan efek ledakan sebelum tank dihapus dari tampilan.
 * Tidak menghitung damage dan tidak menentukan pemenang.
 */
export default class EliminationSystem {
  /** @param {{ onEliminated?: (record: object, tank: object) => void }} handlers */
  constructor({ onEliminated } = {}) {
    this.onEliminated = onEliminated;
    this.records = []; // riwayat permanen (data biasa, tanpa referensi Tank)
    this.entries = []; // tank yang sudah gugur dan masih menunggu efek selesai
    this.roster = new Map(); // id -> { name, tankClass, className } untuk nama killer
  }

  /** Daftarkan seluruh peserta di awal pertandingan. */
  register(tanks) {
    this.roster.clear();
    for (const tank of tanks) {
      this.roster.set(tank.id, {
        name: tank.name,
        tankClass: tank.tankClass,
        className: tank.className,
        personality: tank.personality ?? null,
      });
    }
  }

  /**
   * Eliminasi satu tank. Hanya berlaku satu kali per tank.
   * Tanpa killerId (misalnya faktor lingkungan), field killer berisi null.
   * @returns {object|null} catatan eliminasi, atau null jika sudah tereliminasi
   */
  eliminate(tank, matchTime, killerId = tank.lastHitBy) {
    if (tank.isEliminated) return null;
    if (!tank.eliminate(matchTime)) return null;

    const killer =
      killerId && killerId !== tank.id ? this.roster.get(killerId) : null;
    const record = {
      victimId: tank.id,
      victimName: tank.name,
      victimClass: tank.tankClass,
      killerId: killer ? killerId : null,
      killerName: killer?.name ?? null,
      killerClass: killer?.tankClass ?? null,
      victimPersonality: tank.personality ?? null,
      killerPersonality: killer?.personality ?? null,
      time: matchTime,
      x: tank.x,
      y: tank.y,
    };
    this.records.push(record);

    this.entries.push({
      tank,
      age: 0,
      duration: ELIMINATION_CONFIG.explosionDuration,
    });

    this.onEliminated?.(record, tank);
    return record;
  }

  get pendingCount() {
    return this.entries.length;
  }

  /** Majukan efek; entri yang selesai dibuang sehingga tank hilang dari map. */
  update(deltaTime) {
    let write = 0;
    for (let read = 0; read < this.entries.length; read++) {
      const entry = this.entries[read];
      entry.age += deltaTime;
      if (entry.age < entry.duration) this.entries[write++] = entry;
    }
    this.entries.length = write;
  }

  clear() {
    this.entries.length = 0;
    this.records.length = 0;
    this.roster.clear();
  }

  /** Tank gugur (memudar) lalu ledakan di atasnya. */
  render(ctx) {
    for (const entry of this.entries) {
      const progress = Math.min(1, entry.age / entry.duration);

      ctx.save();
      ctx.globalAlpha = 1 - progress * 0.75;
      entry.tank.render(ctx);
      ctx.restore();
    }
    for (const entry of this.entries) this.renderExplosion(ctx, entry);
  }

  renderExplosion(ctx, entry) {
    const { tank } = entry;
    const progress = Math.min(1, entry.age / entry.duration);
    const eased = 1 - (1 - progress) * (1 - progress);
    const radius = tank.radius * ELIMINATION_CONFIG.explosionScale * eased;
    if (radius < 0.5) return;

    ctx.save();
    ctx.translate(tank.x, tank.y);
    ctx.globalAlpha = 1 - progress;

    ctx.fillStyle = "#ff4d2e";
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#ff9f1a";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.7, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#ffe066";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.4, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = "#ff7a1a";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * TAU + 0.3;
      ctx.moveTo(
        Math.cos(angle) * radius * 0.8,
        Math.sin(angle) * radius * 0.8,
      );
      ctx.lineTo(
        Math.cos(angle) * radius * 1.3,
        Math.sin(angle) * radius * 1.3,
      );
    }
    ctx.stroke();

    ctx.restore();
  }
}

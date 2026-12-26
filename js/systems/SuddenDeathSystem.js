import { GAME_CONFIG, SUDDEN_DEATH_CONFIG } from "../config.js";

const lerp = (from, to, t) => from + (to - from) * t;

/**
 * Timer Sudden Death, Safe Zone yang menyusut, dan damage berkala di luar zona.
 * Tidak mengubah status eliminasi sendiri: damage dilaporkan lewat onDamage(tank, amount).
 * state: "waiting" -> "active" (menyusut) -> "finished" (ukuran minimum).
 */
export default class SuddenDeathSystem {
  /**
   * @param {import("./ArenaManager.js").default} arena
   * @param {{ onStart?: () => void, onDamage?: (tank: object, amount: number) => void }} handlers
   */
  constructor(arena, { onStart, onDamage, finalRect = null } = {}) {
    this.arena = arena;
    this.config = SUDDEN_DEATH_CONFIG;
    this.onStart = onStart;
    this.onDamage = onDamage;

    this.state = "waiting";
    this.elapsed = 0; // detik sejak pertandingan berjalan
    this.shrinkElapsed = 0; // detik sejak Sudden Death aktif
    this.timers = new Map(); // tankId -> detik berada di luar zona

    this.initial = { ...arena.playArea };
    this.final = this.sanitizeFinalRect(finalRect) ?? this.computeFinalRect(); // finalRect dari MapGenerator, atau tengah arena
    this.zone = { ...this.initial };
  }

  /** Persegi minimum berpusat di tengah area bermain, tidak pernah melebihi area bermain. */
  computeFinalRect() {
    const area = this.initial;
    const width = Math.max(1, Math.min(this.config.minWidth, area.width));
    const height = Math.max(1, Math.min(this.config.minHeight, area.height));
    return {
      x: area.x + (area.width - width) / 2,
      y: area.y + (area.height - height) / 2,
      width,
      height,
    };
  }

  /** Terima persegi akhir dari generator peta jika valid dan berada di dalam area bermain; selain itu null. */
  sanitizeFinalRect(rect) {
    if (!rect) return null;
    const a = this.initial;
    if (
      ![rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) ||
      rect.width <= 0 ||
      rect.height <= 0
    ) {
      return null;
    }
    const width = Math.min(rect.width, a.width);
    const height = Math.min(rect.height, a.height);
    return {
      x: Math.min(Math.max(rect.x, a.x), a.x + a.width - width),
      y: Math.min(Math.max(rect.y, a.y), a.y + a.height - height),
      width,
      height,
    };
  }

  get isZoneActive() {
    return this.state !== "waiting";
  }

  /** 0 (ukuran penuh) sampai 1 (ukuran minimum). */
  get progress() {
    return Math.min(1, this.shrinkElapsed / this.config.shrinkDuration);
  }

  get timeUntilStart() {
    return this.state === "waiting"
      ? Math.max(0, this.config.triggerTime - this.elapsed)
      : 0;
  }

  contains(x, y) {
    const z = this.zone;
    return x >= z.x && x <= z.x + z.width && y >= z.y && y <= z.y + z.height;
  }

  /** Majukan timer dan ukuran zona. Dipanggil sekali per frame, sebelum AI. */
  update(deltaTime) {
    const dt = Math.min(deltaTime, GAME_CONFIG.MAX_DELTA_TIME);
    this.elapsed += dt;

    if (this.state === "waiting") {
      if (this.elapsed < this.config.triggerTime) return;
      this.state = "active";
      this.shrinkElapsed = 0;
      this.onStart?.();
      return;
    }

    if (this.state === "active") {
      this.shrinkElapsed += dt;
      const t = this.progress;
      this.zone = {
        x: lerp(this.initial.x, this.final.x, t),
        y: lerp(this.initial.y, this.final.y, t),
        width: lerp(this.initial.width, this.final.width, t),
        height: lerp(this.initial.height, this.final.height, t),
      };
      if (t >= 1) {
        this.zone = { ...this.final };
        this.state = "finished";
      }
    }
  }

  /** Damage berkala untuk tank di luar zona. Dipanggil setelah posisi tank final. */
  applyZoneDamage(tanks, deltaTime) {
    if (this.state === "waiting") return;
    const dt = Math.min(deltaTime, GAME_CONFIG.MAX_DELTA_TIME);
    const { damage, damageInterval } = this.config;

    for (const tank of tanks) {
      if (!tank.alive || tank.isEliminated) {
        this.timers.delete(tank.id);
        continue;
      }

      if (this.contains(tank.x, tank.y)) {
        this.timers.delete(tank.id); // masuk zona: timer di-reset
        continue;
      }

      const time = (this.timers.get(tank.id) ?? 0) + dt;
      if (time >= damageInterval) {
        this.timers.set(tank.id, time - damageInterval);
        this.onDamage?.(tank, damage);
        if (!tank.alive) this.timers.delete(tank.id);
      } else {
        this.timers.set(tank.id, time);
      }
    }
  }

  clear() {
    this.timers.clear();
  }

  /** Area bahaya (merah) dan batas zona. Digambar di bawah peluru dan tank. */
  render(ctx) {
    if (this.state === "waiting") return;
    const { colors } = this.config;
    const area = this.initial;
    const z = this.zone;
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4);

    ctx.save();
    ctx.beginPath();
    ctx.rect(area.x, area.y, area.width, area.height);
    ctx.rect(z.x, z.y, z.width, z.height);
    ctx.fillStyle = colors.danger;
    ctx.fill("evenodd");

    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = colors.border;
    ctx.globalAlpha = 0.6 + 0.4 * pulse;
    ctx.strokeRect(z.x, z.y, z.width, z.height);
    ctx.restore();
  }

  /** Banner peringatan singkat saat Sudden Death dimulai. Digambar paling atas. */
  renderWarning(ctx) {
    if (this.state === "waiting") return;
    const { warningDuration, colors } = this.config;
    if (this.shrinkElapsed >= warningDuration) return;

    const fade = 1 - this.shrinkElapsed / warningDuration;
    const flash = 0.5 + 0.5 * Math.sin(this.shrinkElapsed * 14);

    ctx.save();
    ctx.globalAlpha = fade * (0.35 + 0.65 * flash);
    ctx.lineWidth = 10;
    ctx.strokeStyle = colors.warning;
    ctx.strokeRect(5, 5, this.arena.width - 10, this.arena.height - 10);

    ctx.globalAlpha = fade;
    ctx.font = '800 44px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.85)";
    ctx.strokeText("SUDDEN DEATH", this.arena.width / 2, 100);
    ctx.fillStyle = colors.warning;
    ctx.fillText("SUDDEN DEATH", this.arena.width / 2, 100);
    ctx.restore();
  }
}

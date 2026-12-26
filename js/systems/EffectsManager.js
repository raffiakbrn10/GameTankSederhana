import { EFFECTS_CONFIG } from "../config.js";
import ObjectPool from "./ObjectPool.js";

const TAU = Math.PI * 2;
const FIRE_COLORS = ["#ffe066", "#ff9f1a", "#ff7a1a", "#ff4d2e"];
const KINDS = ["smoke", "fire", "spark"]; // urutan gambar: asap di bawah, percikan di atas
const rand = (min, max) => min + Math.random() * (max - min);

function createParticle() {
  return {
    kind: "fire",
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 1,
    growth: 0,
    drag: 0,
    life: 0,
    maxLife: 1,
    color: "#fff",
  };
}

/**
 * Efek visual: partikel ledakan (ObjectPool) dan screen shake.
 * Partikel hanya hidup selama lifetime-nya; yang habis dikembalikan ke pool, jadi jumlah objek
 * tidak pernah melebihi config.maxParticles. Semua mengikuti waktu simulasi dari GameManager.
 */
export default class EffectsManager {
  constructor(config = EFFECTS_CONFIG) {
    this.config = config;
    this.pool = new ObjectPool(createParticle, {
      initialSize: config.maxParticles,
      maxSize: config.maxParticles,
    });
    this.active = []; // hanya partikel yang sedang hidup (update dan render tidak menyentuh yang tidur)
    this.shake = { time: 0, duration: 0, intensity: 0 };
    this.offset = { x: 0, y: 0 }; // dipakai ulang agar tidak membuat objek tiap frame
  }

  get activeCount() {
    return this.active.length;
  }

  emit(kind, x, y, { speed, size, growth = 0, life, drag, color }) {
    if (this.active.length >= this.config.maxParticles) return; // pool penuh: partikel baru diabaikan
    const p = this.pool.acquire();
    const angle = Math.random() * TAU;
    const velocity = rand(speed[0], speed[1]);
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * velocity;
    p.vy = Math.sin(angle) * velocity;
    p.size = rand(size[0], size[1]);
    p.growth = growth;
    p.drag = drag;
    p.life = 0;
    p.maxLife = rand(life[0], life[1]);
    p.color = color;
    this.active.push(p);
  }

  /** Ledakan di (x, y). radius = radius tank (menentukan skala efek). */
  explode(x, y, radius = 20) {
    const { fireCount, smokeCount, sparkCount, shakeIntensity, shakeDuration } =
      this.config;
    const scale = Math.min(1.8, Math.max(0.6, radius / 20));

    for (let i = 0; i < smokeCount; i++) {
      this.emit("smoke", x, y, {
        speed: [15 * scale, 70 * scale],
        size: [8 * scale, 14 * scale],
        growth: 14 * scale,
        life: [0.8, 1.4],
        drag: 1.5,
        color: "#6b7280",
      });
    }
    for (let i = 0; i < fireCount; i++) {
      this.emit("fire", x, y, {
        speed: [40 * scale, 200 * scale],
        size: [4 * scale, 9 * scale],
        life: [0.35, 0.7],
        drag: 2.5,
        color: FIRE_COLORS[Math.floor(Math.random() * FIRE_COLORS.length)],
      });
    }
    for (let i = 0; i < sparkCount; i++) {
      this.emit("spark", x, y, {
        speed: [150 * scale, 380 * scale],
        size: [1.5, 3],
        life: [0.25, 0.5],
        drag: 1,
        color: "#fff3b0",
      });
    }

    this.addShake(shakeIntensity * Math.min(1.5, scale), shakeDuration);
  }

  /** Percikan kecil berwarna saat power-up diambil (tanpa screen shake). */
  pickup(x, y, color = "#ffffff") {
    for (let i = 0; i < 14; i++) {
      this.emit("spark", x, y, {
        speed: [60, 170],
        size: [2, 3.5],
        life: [0.3, 0.55],
        drag: 2,
        color,
      });
    }
  }

  addShake(intensity, duration) {
    // Ambil yang lebih kuat agar ledakan beruntun tidak saling melemahkan.
    if (
      intensity >=
      this.shake.intensity * (this.shake.time / (this.shake.duration || 1))
    ) {
      this.shake.intensity = intensity;
      this.shake.duration = duration;
      this.shake.time = duration;
    }
  }

  update(dt) {
    if (this.shake.time > 0)
      this.shake.time = Math.max(0, this.shake.time - dt);

    // Kompaksi in-place: partikel yang habis dikembalikan ke pool.
    let write = 0;
    for (let read = 0; read < this.active.length; read++) {
      const p = this.active[read];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.pool.release(p);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const keep = Math.max(0, 1 - p.drag * dt);
      p.vx *= keep;
      p.vy *= keep;
      p.size = Math.max(0.1, p.size + p.growth * dt);
      this.active[write++] = p;
    }
    this.active.length = write;
  }

  /** Offset gambar untuk screen shake (satuan arena). Tidak memengaruhi posisi objek. */
  getShakeOffset() {
    const { time, duration, intensity } = this.shake;
    if (time <= 0 || duration <= 0) {
      this.offset.x = 0;
      this.offset.y = 0;
    } else {
      const magnitude = intensity * (time / duration);
      this.offset.x = (Math.random() - 0.5) * 2 * magnitude;
      this.offset.y = (Math.random() - 0.5) * 2 * magnitude;
    }
    return this.offset;
  }

  render(ctx) {
    if (this.active.length === 0) return;
    ctx.save();
    for (const kind of KINDS) {
      for (const p of this.active) {
        if (p.kind !== kind) continue;
        const t = p.life / p.maxLife;
        const alpha = kind === "smoke" ? 0.5 * (1 - t) : 1 - t;
        const radius = kind === "fire" ? p.size * (1 - t * 0.5) : p.size;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  clear() {
    for (const p of this.active) this.pool.release(p);
    this.active.length = 0;
    this.shake.time = 0;
    this.shake.intensity = 0;
  }
}

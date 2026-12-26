import {
  AI_PERSONALITY_CONFIG,
  getCombatStats,
  getTankClass,
  MOVEMENT_CONFIG,
  POWERUP_CONFIG,
  TANK_VISUALS,
} from "../config.js";
import { angleBetween } from "../utils/MathUtils.js";

const TAU = Math.PI * 2;
const OUTLINE = "rgba(0, 0, 0, 0.55)";
const TRACK_COLOR = "#0b0d10";
const BARREL_COLOR = "#c9ced6";

function roundedRectPath(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export default class Tank {
  /**
   * @param {{ id: string, name: string, tankClass: string }} player data dari Lobby
   * @param {{ accentColor?: string }} options
   */
  constructor(player, { accentColor = "#ffffff", personality = null } = {}) {
    const tankClass = getTankClass(player.tankClass);
    const visual = TANK_VISUALS[player.tankClass];
    if (!tankClass || !visual) {
      throw new Error(`Tank: kelas "${player.tankClass}" tidak dikenal.`);
    }

    // Identitas
    this.id = player.id;
    this.name = player.name;
    this.tankClass = player.tankClass;
    this.className = tankClass.name;

    // Visual
    this.visual = visual;
    this.radius = visual.radius;
    this.color = visual.color;
    this.accentColor = accentColor;
    // AI Personality: diacak sistem saat pertandingan dibuat dan tidak berubah selama pertandingan.
    // Hanya memengaruhi perilaku AI; statistik kelas tidak berubah.
    this.personality = personality; // "aggressive" | "defensive" | "camper" | null

    // Transform
    this.x = 0;
    this.y = 0;
    this.rotation = 0; // arah badan (radian)
    this.turretRotation = 0; // arah laras (radian)

    // Status. HP diisi dari config kelas bila sudah ditentukan (belum ada, jadi null).
    this.alive = true;
    this.combat = getCombatStats(player.tankClass);
    this.maxHP = this.combat.maxHP;
    this.hp = this.maxHP;
    this.lastHitBy = null;
    this.isEliminated = false;
    this.eliminationTime = null; // waktu pertandingan saat tereliminasi

    // Pergerakan (Phase 4). moveCommand diisi AIController, dibaca MovementSystem.
    this.speed =
      MOVEMENT_CONFIG.speeds[player.tankClass] ?? MOVEMENT_CONFIG.defaultSpeed;
    this.velocity = { x: 0, y: 0 };
    this.moveCommand = null; // { direction: { x, y }, speed?: number } atau null

    // Combat (Phase 5). attackCommand diisi AIController, dibaca CombatSystem.
    this.attackCommand = null; // { target: Tank, fire: boolean } atau null
    this.cooldownTimer = Math.random() * this.combat.fireCooldown; // sebar tembakan pertama

    // Efek sementara (Phase 11.1): sisa durasi dalam detik, 0 = tidak aktif.
    this.effects = { shield: 0, rapidFire: 0 };
  }

  setPosition(x, y) {
    this.x = x;
    this.y = y;
  }

  /**
   * Kurangi HP (dijepit 0..maxHP). Mengembalikan damage yang benar-benar masuk.
   * Shield mengalikan damage dengan damageMultiplier, satu kali, di jalur yang sama untuk semua sumber.
   * environment: true = damage zona; tidak dikurangi Shield kecuali blocksZoneDamage menyala.
   */
  takeDamage(amount, sourceId = null, { environment = false } = {}) {
    if (!this.alive || this.hp === null) return 0;

    let damage = Math.max(0, amount);
    const shield = POWERUP_CONFIG.types.shield;
    if (this.effects.shield > 0 && (!environment || shield.blocksZoneDamage)) {
      damage *= shield.damageMultiplier;
    }

    const before = this.hp;
    this.hp = Math.min(this.maxHP, Math.max(0, before - damage));
    this.lastHitBy = sourceId;
    return before - this.hp;
  }

  /** Pulihkan HP (dijepit di maxHP). Mengembalikan HP yang benar-benar bertambah. */
  heal(amount) {
    if (!this.alive || this.isEliminated || this.hp === null) return 0;
    const before = this.hp;
    this.hp = Math.min(this.maxHP, before + Math.max(0, amount));
    return this.hp - before;
  }

  /** Repair hanya jika HP belum penuh; Shield/Rapid Fire hanya jika efek sejenis tidak sedang aktif. */
  canCollectPowerUp(type) {
    if (!this.alive || this.isEliminated) return false;
    if (type === "repair") return this.hp !== null && this.hp < this.maxHP;
    return this.effects[type] <= 0;
  }

  applyEffect(type, duration) {
    if (this.alive && !this.isEliminated && type in this.effects)
      this.effects[type] = duration;
  }

  updateEffects(dt) {
    for (const key in this.effects) {
      if (this.effects[key] > 0)
        this.effects[key] = Math.max(0, this.effects[key] - dt);
    }
  }

  clearEffects() {
    for (const key in this.effects) this.effects[key] = 0;
  }

  /** Cooldown tembakan saat ini; Rapid Fire memperpendeknya sementara tanpa mengubah statistik kelas. */
  getFireCooldown() {
    const base = this.combat.fireCooldown;
    return this.effects.rapidFire > 0
      ? base * POWERUP_CONFIG.types.rapidFire.cooldownMultiplier
      : base;
  }

  /** Indikator efek aktif: gelembung Shield dan busur api Rapid Fire; berkedip saat hampir habis. */
  renderEffects(ctx, time = 0) {
    const { shield, rapidFire } = this.effects;
    if (shield <= 0 && rapidFire <= 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    if (shield > 0) {
      const blink =
        shield < 1.5 ? 0.35 + 0.65 * Math.abs(Math.sin(time * 14)) : 1;
      const color = POWERUP_CONFIG.types.shield.color;
      const r = this.radius + 8 + Math.sin(time * 5) * 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.globalAlpha = 0.16 * blink;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 0.9 * blink;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    if (rapidFire > 0) {
      const blink =
        rapidFire < 1.5 ? 0.35 + 0.65 * Math.abs(Math.sin(time * 14)) : 1;
      ctx.rotate(time * 4);
      ctx.globalAlpha = 0.95 * blink;
      ctx.strokeStyle = POWERUP_CONFIG.types.rapidFire.color;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.setLineDash([8, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 3, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Dipanggil EliminationSystem. Aman dipanggil berulang (hanya berlaku sekali). */
  eliminate(time = null) {
    if (this.isEliminated) return false;
    this.clearEffects();
    this.hp = 0;
    this.alive = false;
    this.isEliminated = true;
    this.eliminationTime = time;
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.moveCommand = null;
    this.attackCommand = null;
    return true;
  }

  /** Orientasi awal saja (badan dan laras menghadap titik). Bukan sistem bidik. */
  faceTowards(targetX, targetY) {
    const angle = angleBetween(this.x, this.y, targetX, targetY);
    this.rotation = angle;
    this.turretRotation = angle;
  }

  /** Badan dan laras. */
  render(ctx) {
    this.renderBody(ctx);
    this.renderTurret(ctx);
  }

  renderBody(ctx) {
    const { radius: r, length, width, trackWidth } = this.visual;
    const hullLength = r * length;
    const hullWidth = r * width;
    const track = r * trackWidth;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    ctx.fillStyle = TRACK_COLOR;
    ctx.fillRect(-hullLength / 2, -hullWidth / 2, hullLength, track);
    ctx.fillRect(-hullLength / 2, hullWidth / 2 - track, hullLength, track);

    roundedRectPath(
      ctx,
      -hullLength / 2 + 1,
      -hullWidth / 2 + track * 0.7,
      hullLength - 2,
      hullWidth - track * 1.4,
      r * 0.25,
    );
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();

    ctx.restore();
  }

  renderTurret(ctx) {
    const {
      radius: r,
      barrelLength,
      barrelWidth,
      muzzle,
      spread = 0,
    } = this.visual;
    const length = r * barrelLength;
    const bw = r * barrelWidth;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.turretRotation);

    ctx.fillStyle = BARREL_COLOR;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.5;

    if (muzzle === "triple") {
      // Laras pendek dengan tiga ujung menyebar (ciri Shotgunner)
      const base = length * 0.6;
      ctx.fillRect(0, -bw / 2, base, bw);
      ctx.strokeRect(0, -bw / 2, base, bw);

      const prong = length * 0.55;
      ctx.strokeStyle = BARREL_COLOR;
      ctx.lineWidth = bw * 0.7;
      ctx.lineCap = "round";
      for (const angle of [-spread, 0, spread]) {
        ctx.beginPath();
        ctx.moveTo(base, 0);
        ctx.lineTo(base + Math.cos(angle) * prong, Math.sin(angle) * prong);
        ctx.stroke();
      }
    } else {
      ctx.fillRect(0, -bw / 2, length, bw);
      ctx.strokeRect(0, -bw / 2, length, bw);

      if (muzzle === "brake") {
        // Moncong Sniper
        ctx.fillRect(length - r * 0.45, -bw, r * 0.45, bw * 2);
        ctx.strokeRect(length - r * 0.45, -bw, r * 0.45, bw * 2);
      } else if (muzzle === "wide") {
        // Moncong tebal Heavy
        ctx.fillRect(length - r * 0.3, -bw * 0.65, r * 0.3, bw * 1.3);
        ctx.strokeRect(length - r * 0.3, -bw * 0.65, r * 0.3, bw * 1.3);
      }
    }

    // Kubah turret dengan warna identitas peserta
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, TAU);
    ctx.fillStyle = "#1b1f27";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = this.accentColor;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, TAU);
    ctx.fillStyle = this.accentColor;
    ctx.fill();

    ctx.restore();
  }

  /**
   * Nametag dan health bar, digambar tanpa rotasi sehingga selalu terbaca.
   * @param {number} viewScale piksel layar per satuan arena (untuk ukuran teks di layar kecil)
   */
  /**
   * Nametag, personality, dan health bar, digambar tanpa rotasi sehingga selalu terbaca.
   * Urutan dari atas: nama, personality (lebih kecil), health bar, tank.
   * @param {number} viewScale piksel layar per satuan arena (untuk ukuran teks di layar kecil)
   */
  renderOverlay(ctx, viewScale = 1) {
    if (this.isEliminated) return;
    ctx.save();

    let y = this.y - this.radius - 6;

    if (this.hp !== null && this.maxHP) {
      const barWidth = 48; // sama untuk semua kelas
      const barHeight = 5;
      const ratio = Math.max(0, Math.min(1, this.hp / this.maxHP));
      const barX = this.x - barWidth / 2;
      const barY = y - barHeight;

      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.fillRect(barX - 1, barY - 1, barWidth + 2, barHeight + 2);
      ctx.fillStyle =
        ratio > 0.5 ? "#3ddc84" : ratio > 0.25 ? "#f5c542" : "#ff4d4d";
      ctx.fillRect(barX, barY, barWidth * ratio, barHeight);
      y = barY - 4;
    }

    const family = 'system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.lineJoin = "round";

    // Personality: tepat di bawah nama, di atas health bar, dengan font lebih kecil dan warna per jenis.
    const info = this.personality
      ? AI_PERSONALITY_CONFIG.types[this.personality]
      : null;
    if (info) {
      const small = Math.max(9, 9 / viewScale);
      ctx.font = `700 ${small}px ${family}`;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.85)";
      ctx.strokeText(info.label, this.x, y);
      ctx.fillStyle = info.color;
      ctx.fillText(info.label, this.x, y);
      y -= small + 2;
    }

    const fontSize = Math.max(12, 12 / viewScale);
    ctx.font = `600 ${fontSize}px ${family}`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.85)";
    ctx.strokeText(this.name, this.x, y);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(this.name, this.x, y);

    ctx.restore();
  }
}

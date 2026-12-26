import {
  AI_CONFIG,
  EVASION_CONFIG,
  POWERUP_CONFIG,
  SUDDEN_DEATH_CONFIG,
} from "../config.js";
import {
  circleIntersectsRect,
  predictBulletThreat,
  segmentIntersectsRect,
} from "../utils/CollisionUtils.js";
import { clamp, distance } from "../utils/MathUtils.js";
import { getProfile } from "./AIPersonality.js";

// Urutan sudut menyimpang (radian) yang dicoba saat jalur terblokir.
const AVOID_OFFSETS = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.0, -2.0];

// Kandidat arah menghindar relatif terhadap arah "menjauhi lintasan peluru".
// Sisi yang sama dicoba dulu, lalu sisi seberangnya (+PI).
const DODGE_OFFSETS = [
  0,
  0.5,
  -0.5,
  1.0,
  -1.0,
  Math.PI,
  Math.PI + 0.5,
  Math.PI - 0.5,
];

function normalize(x, y) {
  const length = Math.hypot(x, y);
  return length < 1e-6 ? { x: 0, y: 0 } : { x: x / length, y: y / length };
}

/** Campur dua arah: bobot w untuk a, (1 - w) untuk b. w >= 1 mengembalikan a apa adanya. */
function blend(a, w, b) {
  if (w >= 1) return a;
  const mixed = normalize(a.x * w + b.x * (1 - w), a.y * w + b.y * (1 - w));
  return mixed.x === 0 && mixed.y === 0 ? a : mixed;
}

/**
 * AI memutuskan: target, gerakan (moveCommand), dan serangan (attackCommand).
 * Prioritas gerak: (1) hindari peluru, (2) hindari rintangan, (3) hindari tank lain / zona,
 * (4) power-up, (5) perilaku sesuai personality dan kelas.
 *
 * Personality (tank.personality, ditetapkan saat pertandingan dibuat) hanya mengubah PARAMETER keputusan
 * lewat state.profile (lihat AI_PERSONALITY_CONFIG). Eksekusi tetap oleh MovementSystem dan CombatSystem.
 */
export default class AIController {
  /** @param {import("./ArenaManager.js").default} arena */
  constructor(arena) {
    this.arena = arena;
    this.solids = arena.getSolids();
    this.states = new Map();
    this.zone = null;
    this.powerUps = [];
  }

  reset() {
    this.states.clear();
  }

  /** Hapus state AI tank yang sudah tereliminasi. */
  forget(tankId) {
    this.states.delete(tankId);
  }

  getTarget(tank) {
    return this.states.get(tank.id)?.target ?? null;
  }

  isEvading(tank) {
    return (this.states.get(tank.id)?.dodgeTimer ?? 0) > 0;
  }

  /**
   * @param {object[]} bullets daftar peluru aktif dari ProjectileSystem
   * @param {object|null} zone Safe Zone { x, y, width, height } saat Sudden Death aktif
   * @param {object[]} powerUps daftar power-up di arena
   */
  update(tanks, deltaTime, bullets = [], zone = null, powerUps = []) {
    this.zone = zone; // Safe Zone aktif, atau null jika Sudden Death belum mulai
    this.powerUps = powerUps; // daftar power-up di arena

    const activeIds = new Set();
    for (const bullet of bullets) if (bullet.active) activeIds.add(bullet.id);

    for (const tank of tanks) {
      if (!tank.alive) {
        tank.moveCommand = null;
        tank.attackCommand = null;
        continue;
      }

      const state = this.getState(tank);
      state.clock += deltaTime; // jam per tank
      this.trackProgress(tank, state, deltaTime);
      this.scanThreats(tank, tanks, state, bullets, activeIds, deltaTime);

      state.decisionTimer -= deltaTime;
      if (state.decisionTimer <= 0) {
        state.decisionTimer = state.decisionInterval; // interval keputusan mengikuti personality
        this.decide(tank, tanks, state);
      }
    }
  }

  getState(tank) {
    let state = this.states.get(tank.id);
    if (!state) {
      // Profil diambil dari personality tank yang sudah ditetapkan saat pertandingan dibuat (tidak diacak ulang).
      const profile = getProfile(tank.personality);
      state = {
        profile,
        decisionInterval:
          AI_CONFIG.decisionInterval * profile.decisionIntervalFactor,
        decisionTimer: Math.random() * AI_CONFIG.decisionInterval, // sebar beban antar tank
        target: null,
        strafeSign: Math.random() < 0.5 ? 1 : -1,
        strafeTimer: 1.5 + Math.random() * 1.5,
        avoidSide: 1,
        progressTimer: 0,
        lastX: tank.x,
        lastY: tank.y,
        unstuckTimer: 0,
        unstuckAngle: 0,
        clock: 0,
        hasLineOfSight: true,
        // Power-up
        powerUpGoal: null,
        goalSince: 0,
        skipUntil: new Map(),
        // Camper: posisi strategis
        camp: {
          spot: null,
          holding: false,
          holdUntil: 0,
          lastPick: -999,
          noLosSince: null,
        },
        // Evasion
        scanTimer: Math.random() * EVASION_CONFIG.scanInterval,
        dodgeTimer: 0,
        dodgeDir: null,
        dodgeBulletId: null,
        noticed: new Map(), // bulletId -> apakah AI menyadari peluru itu
      };
      this.states.set(tank.id, state);
    }
    return state;
  }

  /** Deteksi tank yang macet lalu beri arah acak sementara. */
  trackProgress(tank, state, deltaTime) {
    if (state.unstuckTimer > 0) state.unstuckTimer -= deltaTime;

    state.progressTimer += deltaTime;
    if (state.progressTimer < AI_CONFIG.stuckCheckInterval) return;
    state.progressTimer = 0;

    const moved = distance(tank.x, tank.y, state.lastX, state.lastY);
    state.lastX = tank.x;
    state.lastY = tank.y;

    if (
      tank.moveCommand &&
      moved < AI_CONFIG.stuckDistance &&
      state.unstuckTimer <= 0
    ) {
      const toCenter = Math.atan2(
        this.arena.height / 2 - tank.y,
        this.arena.width / 2 - tank.x,
      );
      state.unstuckAngle = toCenter + (Math.random() - 0.5) * 2;
      state.unstuckTimer = AI_CONFIG.unstuckDuration;
    }
  }

  /* ---------- Evasion ---------- */

  scanThreats(tank, tanks, state, bullets, activeIds, deltaTime) {
    if (state.dodgeTimer > 0) {
      state.dodgeTimer -= deltaTime;
      if (state.dodgeTimer <= 0) {
        state.dodgeBulletId = null;
        state.decisionTimer = 0; // kembali ke perilaku normal segera
      }
    }

    state.scanTimer -= deltaTime;
    if (state.scanTimer > 0) return;
    state.scanTimer = EVASION_CONFIG.scanInterval;

    // Buang catatan peluru yang sudah tidak ada agar tidak menumpuk.
    for (const id of state.noticed.keys()) {
      if (!activeIds.has(id)) state.noticed.delete(id);
    }

    const threat = this.findThreat(tank, state, bullets);
    if (!threat) return;
    if (state.dodgeTimer > 0 && threat.bulletId === state.dodgeBulletId) return; // sudah menghindari ini

    const direction = this.pickDodgeDirection(tank, tanks, threat, state);
    if (!direction) return; // tidak ada jalur aman: lanjutkan perilaku normal

    state.dodgeDir = direction;
    state.dodgeTimer =
      EVASION_CONFIG.commitTime * state.profile.dodgeCommitFactor;
    state.dodgeBulletId = threat.bulletId;
    tank.moveCommand = { direction, speed: tank.speed, evade: true };
  }

  /** Peluru lawan paling mendesak yang lintasannya akan mengenai tank. */
  findThreat(tank, state, bullets) {
    let best = null;

    for (const bullet of bullets) {
      if (!bullet.active || bullet.ownerId === tank.id) continue;

      const threat = predictBulletThreat(
        bullet,
        tank,
        EVASION_CONFIG.predictionHorizon,
        EVASION_CONFIG.threatMargin,
      );
      if (!threat) continue;

      // Lintasan terhalang dinding/blok sebelum mencapai tank: bukan ancaman langsung.
      const blocked = this.blockedLine(
        bullet.x,
        bullet.y,
        threat.impactX,
        threat.impactY,
      );
      if (blocked) continue;

      // AI tidak sempurna: tiap peluru hanya disadari dengan peluang sesuai personality.
      let noticed = state.noticed.get(bullet.id);
      if (noticed === undefined) {
        noticed = Math.random() < state.profile.reactionChance;
        state.noticed.set(bullet.id, noticed);
      }
      if (!noticed) continue;

      if (!best || threat.time < best.time)
        best = { ...threat, bulletId: bullet.id };
    }
    return best;
  }

  /** Arah tegak lurus lintasan peluru yang jalurnya bebas dari blok dan tank lain. */
  pickDodgeDirection(tank, tanks, threat, state) {
    const side = threat.miss < 2 ? state.strafeSign : threat.side; // tepat di jalur: pilih acak konsisten
    const baseAngle = Math.atan2(threat.dirX * side, -threat.dirY * side);
    const reach = tank.radius * EVASION_CONFIG.dodgeLookAhead;
    const clearance = tank.radius + AI_CONFIG.obstacleMargin;

    for (const offset of DODGE_OFFSETS) {
      const dirX = Math.cos(baseAngle + offset);
      const dirY = Math.sin(baseAngle + offset);
      if (!this.isPathClear(tank, dirX, dirY, reach, clearance)) continue;
      if (this.isBlockedByTank(tank, tanks, dirX, dirY, reach)) continue;
      return { x: dirX, y: dirY };
    }
    return null;
  }

  isBlockedByTank(tank, tanks, dirX, dirY, reach) {
    for (const other of tanks) {
      if (other === tank || !other.alive) continue;
      for (const fraction of [0.5, 1]) {
        const px = tank.x + dirX * reach * fraction;
        const py = tank.y + dirY * reach * fraction;
        if (distance(px, py, other.x, other.y) < tank.radius + other.radius + 8)
          return true;
      }
    }
    return false;
  }

  /* ---------- Keputusan utama ---------- */

  decide(tank, tanks, state) {
    const target = this.selectTarget(tank, tanks, state);
    this.decideAttack(tank, target, state);

    // Prioritas 1: menghindari peluru mengesampingkan gerak normal.
    if (state.dodgeTimer > 0 && state.dodgeDir) {
      tank.moveCommand = {
        direction: state.dodgeDir,
        speed: tank.speed,
        evade: true,
      };
      return;
    }

    if (state.unstuckTimer > 0) {
      this.issue(tank, state, {
        x: Math.cos(state.unstuckAngle),
        y: Math.sin(state.unstuckAngle),
      });
      return;
    }

    // Prioritas 2: di luar Safe Zone -> menuju zona aman (rintangan dan tank lain tetap dihindari).
    const zone = this.zone;
    if (zone && !this.insideZone(tank, zone)) {
      this.issue(
        tank,
        state,
        this.steer(tank, tanks, this.zoneVector(tank, zone)),
      );
      return;
    }

    // Prioritas 3: power-up (hanya jika aman dan berguna). Menembak tetap berjalan lewat attackCommand.
    const seek = this.pickPowerUp(tank, tanks, target, state);
    if (seek) {
      this.issue(tank, state, this.steer(tank, tanks, seek));
      return;
    }

    if (!target) {
      tank.moveCommand = null;
      return;
    }

    // Prioritas 4: gerak sesuai personality (null = Camper menahan posisi).
    let desired = this.desiredDirection(tank, tanks, target, state);
    if (desired === null) {
      tank.moveCommand = null;
      return;
    }

    // Di dalam zona tetapi dekat tepi: dorong ke dalam agar tidak keluar saat zona menyusut.
    if (zone) {
      const back = this.zoneVector(tank, zone);
      const weight = Math.min(1, back.dist / SUDDEN_DEATH_CONFIG.aiEdgeBand);
      if (weight > 0) {
        const biased = normalize(
          desired.x + back.x * weight * 1.5,
          desired.y + back.y * weight * 1.5,
        );
        if (biased.x !== 0 || biased.y !== 0) desired = biased;
      }
    }

    this.issue(tank, state, this.steer(tank, tanks, desired));
  }

  /**
   * Arah gerak berdasarkan personality: jarak ideal (kelas x personality), mundur saat HP rendah,
   * dan untuk Camper menahan posisi di titik strategis. Mengembalikan null jika harus diam.
   */
  desiredDirection(tank, tanks, target, state) {
    const p = state.profile;
    const dx = target.x - tank.x;
    const dy = target.y - tank.y;
    const dist = Math.hypot(dx, dy);
    const toward = normalize(dx, dy);
    const side = {
      x: -toward.y * state.strafeSign,
      y: toward.x * state.strafeSign,
    };
    const hpRatio = tank.maxHP ? tank.hp / tank.maxHP : 1;
    const targetHpRatio = target.maxHP ? target.hp / target.maxHP : 1;

    // Jarak ideal = jarak kelas x personality, dibatasi jangkauan senjata dan ukuran fisik tank.
    let preferred =
      (AI_CONFIG.preferredDistance[tank.tankClass] ??
        AI_CONFIG.defaultPreferredDistance) * p.preferredFactor;
    if (targetHpRatio < p.finisherHpRatio) preferred *= p.finisherFactor; // menekan target yang lemah
    preferred = Math.min(preferred, tank.combat.detectionRange * 0.85);
    preferred = Math.max(
      preferred,
      tank.radius + target.radius + p.minContactGap,
    );
    const band = AI_CONFIG.distanceTolerance * p.bandFactor;

    // Mundur jika HP rendah dan ada lawan dekat (ambang bergantung personality).
    if (p.retreatHpRatio > 0 && hpRatio < p.retreatHpRatio) {
      const threat = this.nearestEnemy(tank, tanks);
      if (threat && threat.dist < p.retreatRange) {
        const away = normalize(tank.x - threat.tank.x, tank.y - threat.tank.y);
        return blend(away, p.retreatWeight, side);
      }
    }

    if (p.holdPosition)
      return this.campDirection(
        tank,
        tanks,
        state,
        preferred,
        band,
        dist,
        toward,
        side,
      );
    return this.standardDirection(
      state,
      p,
      dist,
      toward,
      side,
      preferred,
      band,
    );
  }

  /** Dekati / mundur / berputar mengelilingi target sesuai jarak ideal. */
  standardDirection(state, p, dist, toward, side, preferred, band) {
    // Tanpa garis pandang, menjaga jarak tidak berguna: dekati target.
    if (dist > preferred + band || !state.hasLineOfSight) {
      return blend(toward, p.approachWeight, side);
    }
    if (dist < preferred - band) {
      return blend({ x: -toward.x, y: -toward.y }, p.retreatWeight, side);
    }

    // Dalam jarak ideal: berputar mengelilingi target; arah baru tidak sering berganti.
    state.strafeTimer -= state.decisionInterval;
    if (state.strafeTimer <= 0) {
      if (Math.random() < p.strafeFlipChance) state.strafeSign *= -1;
      state.strafeTimer =
        p.strafeMin + Math.random() * (p.strafeMax - p.strafeMin);
    }
    return { x: -toward.y * state.strafeSign, y: toward.x * state.strafeSign };
  }

  /**
   * Camper: cari posisi strategis, menuju ke sana, lalu diam dan menembak. Pindah hanya jika:
   * lawan terlalu dekat, tidak ada garis pandang cukup lama, posisi di luar Safe Zone, atau masa bertahan habis.
   */
  campDirection(tank, tanks, state, preferred, band, dist, toward, side) {
    const p = state.profile;
    const camp = state.camp;
    const now = state.clock;
    const zone = this.zone;
    const minEnemy = Math.min(p.minEnemyDistance, preferred * 0.9);
    const nearest = this.nearestEnemy(tank, tanks);

    const threatened = nearest !== null && nearest.dist < minEnemy;

    if (state.hasLineOfSight) camp.noLosSince = null;
    else if (camp.noLosSince === null) camp.noLosSince = now;
    const blind =
      camp.noLosSince !== null && now - camp.noLosSince > p.noLosRelocate;

    const inset = tank.radius + SUDDEN_DEATH_CONFIG.aiInset;
    const spotOutside =
      camp.spot !== null &&
      zone !== null &&
      (camp.spot.x < zone.x + inset ||
        camp.spot.x > zone.x + zone.width - inset ||
        camp.spot.y < zone.y + inset ||
        camp.spot.y > zone.y + zone.height - inset);
    const holdExpired = camp.holding && now >= camp.holdUntil;

    const needsSpot =
      camp.spot === null || threatened || blind || spotOutside || holdExpired;
    if (needsSpot && now - camp.lastPick >= p.repickCooldown) {
      camp.lastPick = now;
      const spot = this.findVantagePoint(tank, tanks, preferred, minEnemy, p);
      if (spot) {
        camp.spot = spot;
        camp.holding = false;
        camp.noLosSince = null;
      } else if (spotOutside) {
        camp.spot = null;
      }
    }

    if (camp.spot) {
      if (distance(tank.x, tank.y, camp.spot.x, camp.spot.y) > p.arriveRadius) {
        camp.holding = false;
        return normalize(camp.spot.x - tank.x, camp.spot.y - tank.y); // menuju posisi
      }
      if (!camp.holding) {
        camp.holding = true;
        camp.holdUntil =
          now + p.holdMin + Math.random() * (p.holdMax - p.holdMin);
      }
      return null; // bertahan: CombatSystem tetap membidik dan menembak
    }

    // Belum ada posisi yang layak: jaga jarak seperti biasa.
    return this.standardDirection(
      state,
      p,
      dist,
      toward,
      side,
      preferred,
      band,
    );
  }

  /**
   * Cari posisi strategis di sekitar tank: bebas rintangan, di dalam Safe Zone, tidak terlalu dekat lawan,
   * banyak lawan terlihat (garis pandang), jarak ke lawan mendekati jarak tembak ideal, dekat perlindungan (blok),
   * dengan penalti perpindahan agar tidak berpindah jauh tanpa alasan.
   */
  findVantagePoint(tank, tanks, preferred, minEnemy, p) {
    const enemies = [];
    for (const other of tanks)
      if (other !== tank && other.alive) enemies.push(other);
    if (enemies.length === 0) return null;

    const zone = this.zone;
    const inset = tank.radius + SUDDEN_DEATH_CONFIG.aiInset;
    const clearance = tank.radius + AI_CONFIG.obstacleMargin;
    const range = tank.combat.detectionRange;
    const coverFactor = tank.combat.maxBounces > 0 ? p.ricochetCoverFactor : 1;

    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; i < p.vantageSamples; i++) {
      const angle = Math.random() * Math.PI * 2;
      const reach =
        p.vantageMin + Math.random() * (p.vantageMax - p.vantageMin);
      const x = tank.x + Math.cos(angle) * reach;
      const y = tank.y + Math.sin(angle) * reach;

      if (!this.arena.isPositionFree(x, y, clearance)) continue;
      if (
        zone &&
        (x < zone.x + inset ||
          x > zone.x + zone.width - inset ||
          y < zone.y + inset ||
          y > zone.y + zone.height - inset)
      ) {
        continue;
      }

      let nearest = Infinity;
      let visible = 0;
      for (const enemy of enemies) {
        const d = distance(x, y, enemy.x, enemy.y);
        if (d < nearest) nearest = d;
        if (d <= range && !this.blockedLine(x, y, enemy.x, enemy.y)) visible++;
      }
      if (nearest < minEnemy) continue; // terlalu dekat lawan

      const fit = 1 - Math.min(1, Math.abs(nearest - preferred) / preferred);
      const cover = this.hasCover(x, y, p.coverRange)
        ? p.coverBonus * coverFactor
        : 0;
      const score =
        p.visibilityWeight * Math.min(visible, 3) +
        p.distanceFitWeight * fit +
        cover -
        p.travelPenalty * reach;
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
    return best;
  }

  nearestEnemy(tank, tanks) {
    let best = null;
    let bestDistance = Infinity;
    for (const other of tanks) {
      if (other === tank || !other.alive) continue;
      const d = distance(tank.x, tank.y, other.x, other.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = other;
      }
    }
    return best ? { tank: best, dist: bestDistance } : null;
  }

  /** Ada blok (bukan dinding luar) dalam jarak `range` dari titik: dianggap perlindungan. */
  hasCover(x, y, range) {
    for (const obstacle of this.arena.obstacles) {
      if (circleIntersectsRect(x, y, range, obstacle)) return true;
    }
    return false;
  }

  blockedLine(x1, y1, x2, y2) {
    for (const solid of this.solids) {
      if (segmentIntersectsRect(x1, y1, x2, y2, solid)) return true;
    }
    return false;
  }

  /**
   * Keputusan serang. Batas jarak tembak dan perilaku saat menghindar mengikuti personality.
   * Di luar itu, target tetap dibidik (CombatSystem) tetapi tidak ditembak.
   */
  decideAttack(tank, target, state) {
    if (!target) {
      tank.attackCommand = null;
      state.hasLineOfSight = true;
      return;
    }
    const p = state.profile;
    const inRange =
      distance(tank.x, tank.y, target.x, target.y) <=
      tank.combat.detectionRange * p.fireRangeFactor;
    state.hasLineOfSight = this.hasLineOfSight(tank, target);
    const evading = state.dodgeTimer > 0;
    tank.attackCommand = {
      target,
      fire: inRange && state.hasLineOfSight && (p.fireWhileEvading || !evading),
    };
  }

  hasLineOfSight(tank, target) {
    return !this.blockedLine(tank.x, tank.y, target.x, target.y);
  }

  /**
   * Pilih target dengan skor (lebih kecil = lebih baik) sesuai personality: jarak, dikurangi bias
   * untuk lawan lemah / dalam jangkauan / terlihat. Histeresis mencegah target berganti-ganti.
   * Profil netral memberi skor = jarak (perilaku lama: lawan terdekat).
   */
  selectTarget(tank, tanks, state) {
    const p = state.profile;
    let best = null;
    let bestScore = Infinity;
    for (const other of tanks) {
      if (other === tank || !other.alive) continue;
      const score = this.targetScore(tank, other, p);
      if (score < bestScore) {
        best = other;
        bestScore = score;
      }
    }

    const current = state.target;
    if (current && current.alive && current !== best) {
      const currentScore = this.targetScore(tank, current, p);
      if (bestScore >= currentScore * 0.8) return current;
    }

    state.target = best;
    return best;
  }

  targetScore(tank, other, p) {
    const d = distance(tank.x, tank.y, other.x, other.y);
    const hpRatio = other.maxHP ? other.hp / other.maxHP : 1;
    let score = d * (1 - p.weaknessBias * (1 - hpRatio)); // lawan lemah terlihat lebih dekat
    if (p.inRangeBias > 0 && d <= tank.combat.detectionRange)
      score *= 1 - p.inRangeBias;
    if (p.visibleBias > 0 && this.hasLineOfSight(tank, other))
      score *= 1 - p.visibleBias;
    return score;
  }

  /**
   * Arah menuju power-up yang layak dikejar, atau null. Dipanggil setelah menghindari peluru dan zona,
   * jadi keselamatan selalu lebih penting. Jangkauan, kewaspadaan, ambang HP, dan nilai tiap jenis item
   * mengikuti profil personality (state.profile.powerUp).
   */
  pickPowerUp(tank, tanks, target, state) {
    const items = this.powerUps;
    if (!items || items.length === 0) {
      state.powerUpGoal = null;
      if (state.skipUntil.size) state.skipUntil.clear();
      return null;
    }
    const cfg = POWERUP_CONFIG.ai;
    const pu = state.profile.powerUp;
    const hpRatio = tank.maxHP ? tank.hp / tank.maxHP : 1;
    const lowHp = hpRatio < (pu.lowHpRatio ?? cfg.lowHpRatio);

    if (
      target &&
      state.hasLineOfSight &&
      !lowHp &&
      distance(tank.x, tank.y, target.x, target.y) <
        cfg.engagedRange * pu.engagedFactor
    ) {
      state.powerUpGoal = null;
      return null;
    }

    const range = cfg.seekRange * pu.rangeFactor * (lowHp ? 1.5 : 1);
    const zone = this.zone;
    let best = null;
    let bestScore = 0;
    for (const item of items) {
      if (!item.active || !tank.canCollectPowerUp(item.type)) continue;
      if ((state.skipUntil.get(item.id) ?? 0) > state.clock) continue;
      const d = distance(tank.x, tank.y, item.x, item.y);
      if (d > range) continue;
      if (
        zone &&
        (item.x < zone.x + cfg.zoneMargin ||
          item.x > zone.x + zone.width - cfg.zoneMargin ||
          item.y < zone.y + cfg.zoneMargin ||
          item.y > zone.y + zone.height - cfg.zoneMargin)
      ) {
        continue;
      }

      let risky = false;
      for (const other of tanks) {
        if (other === tank || !other.alive) continue;
        const od = distance(other.x, other.y, item.x, item.y);
        if (
          od < cfg.itemDangerRadius * pu.dangerFactor + other.radius ||
          od < d * cfg.rivalFactor
        ) {
          risky = true;
          break;
        }
      }
      if (risky) continue;

      let value = cfg.value[item.type];
      if (item.type === "repair") {
        value =
          cfg.value.repairBase +
          (cfg.value.repairLowHp - cfg.value.repairBase) * (1 - hpRatio);
      }
      value *= pu.weights[item.type] ?? 1;
      if (lowHp && (item.type === "repair" || item.type === "shield"))
        value *= pu.needBoost;

      let score = value / (d + 60);
      if (state.powerUpGoal === item.id) score *= cfg.commitBonus;
      if (score > bestScore) {
        bestScore = score;
        best = item;
      }
    }

    if (!best) {
      state.powerUpGoal = null;
      return null;
    }
    if (state.powerUpGoal !== best.id) {
      state.powerUpGoal = best.id;
      state.goalSince = state.clock;
    } else if (state.clock - state.goalSince > cfg.giveUpAfter) {
      // Terhalang atau terlalu lama: menyerah untuk item ini.
      state.skipUntil.set(best.id, state.clock + 999);
      state.powerUpGoal = null;
      return null;
    }
    return normalize(best.x - tank.x, best.y - tank.y);
  }

  /** Gabungkan arah yang diinginkan dengan dorongan menjauh dari tank lain yang terlalu dekat. */
  steer(tank, tanks, desired) {
    let repelX = 0;
    let repelY = 0;
    for (const other of tanks) {
      if (other === tank || !other.alive) continue;
      const range = tank.radius + other.radius + AI_CONFIG.tankAvoidDistance;
      const ox = tank.x - other.x;
      const oy = tank.y - other.y;
      const d = Math.hypot(ox, oy);
      if (d >= range || d < 1e-6) continue;
      const weight = 1 - d / range;
      repelX += (ox / d) * weight;
      repelY += (oy / d) * weight;
    }

    const combined = normalize(desired.x + repelX * 2, desired.y + repelY * 2);
    return combined.x === 0 && combined.y === 0 ? desired : combined;
  }

  /** Sama dengan SuddenDeathSystem.contains: berdasarkan titik pusat tank. */
  insideZone(tank, zone) {
    return (
      tank.x >= zone.x &&
      tank.x <= zone.x + zone.width &&
      tank.y >= zone.y &&
      tank.y <= zone.y + zone.height
    );
  }

  /**
   * Arah (satuan) dan jarak ke titik terdekat di dalam zona yang diperkecil
   * (radius tank + aiInset). dist = 0 jika tank sudah di dalam area aman yang nyaman.
   */
  zoneVector(tank, zone) {
    const inset = tank.radius + SUDDEN_DEATH_CONFIG.aiInset;
    const minX = zone.x + inset;
    const maxX = zone.x + zone.width - inset;
    const minY = zone.y + inset;
    const maxY = zone.y + zone.height - inset;

    const targetX =
      minX > maxX ? zone.x + zone.width / 2 : clamp(tank.x, minX, maxX);
    const targetY =
      minY > maxY ? zone.y + zone.height / 2 : clamp(tank.y, minY, maxY);

    const dx = targetX - tank.x;
    const dy = targetY - tank.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-6) return { x: 0, y: 0, dist: 0 };
    return { x: dx / dist, y: dy / dist, dist };
  }

  issue(tank, state, desired) {
    const direction = this.avoidObstacles(tank, desired, state);
    tank.moveCommand = { direction, speed: tank.speed };
  }

  /** Pilih arah paling dekat dengan yang diinginkan tetapi jalurnya bebas. */
  avoidObstacles(tank, desired, state) {
    const baseAngle = Math.atan2(desired.y, desired.x);
    const lookAhead = tank.radius * AI_CONFIG.lookAheadFactor;
    const clearance = tank.radius + AI_CONFIG.obstacleMargin;

    for (const offset of AVOID_OFFSETS) {
      const angle = baseAngle + offset * state.avoidSide;
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);

      if (this.isPathClear(tank, dirX, dirY, lookAhead, clearance)) {
        if (offset !== 0) state.avoidSide = Math.sign(offset * state.avoidSide);
        return { x: dirX, y: dirY };
      }
    }

    // Semua arah terblokir: berbalik. Jika tetap macet, trackProgress akan menolong.
    return { x: -desired.x, y: -desired.y };
  }

  isPathClear(tank, dirX, dirY, lookAhead, clearance) {
    for (const fraction of [0.5, 1]) {
      const px = tank.x + dirX * lookAhead * fraction;
      const py = tank.y + dirY * lookAhead * fraction;
      if (!this.arena.isPositionFree(px, py, clearance)) return false;
    }
    return true;
  }
}

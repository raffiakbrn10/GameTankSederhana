import { COMBAT_CONFIG } from "../config.js";
import Bullet from "../entities/Bullet.js";
import {
  angleBetween,
  angleDifference,
  distance,
  rotateTowards,
} from "../utils/MathUtils.js";

/**
 * Menjalankan keputusan serang dari AIController: membidik, memeriksa cooldown,
 * membuat peluru sesuai kelas, dan menerapkan damage.
 */
export default class CombatSystem {
  /**
   * @param {import("./ProjectileSystem.js").default} projectiles
   * @param {{ onTankDown?: (tank: object) => void }} handlers dipanggil saat HP tank mencapai 0
   */
  constructor(projectiles, { onTankDown } = {}) {
    this.projectiles = projectiles;
    this.onTankDown = onTankDown;
  }

  update(tanks, deltaTime) {
    for (const tank of tanks) {
      if (!tank.alive) continue;

      tank.cooldownTimer = Math.max(0, tank.cooldownTimer - deltaTime);

      const command = tank.attackCommand;
      const target = command?.target;

      if (!target || !target.alive || target === tank) {
        tank.attackCommand = null;
        // Tanpa target, laras kembali mengikuti arah badan.
        tank.turretRotation = rotateTowards(
          tank.turretRotation,
          tank.rotation,
          COMBAT_CONFIG.turretTurnRate * deltaTime,
        );
        continue;
      }

      const aimAngle = this.computeAimAngle(tank, target);
      tank.turretRotation = rotateTowards(
        tank.turretRotation,
        aimAngle,
        COMBAT_CONFIG.turretTurnRate * deltaTime,
      );

      if (!command.fire || tank.cooldownTimer > 0) continue;
      if (
        Math.abs(angleDifference(tank.turretRotation, aimAngle)) >
        COMBAT_CONFIG.fireAngleTolerance
      ) {
        continue;
      }
      this.fire(tank);
    }
  }

  /** Sudut bidik 360° ke target, dengan prediksi sederhana jika target bergerak. */
  computeAimAngle(tank, target) {
    let targetX = target.x;
    let targetY = target.y;

    if (COMBAT_CONFIG.leadTargets) {
      const dist = distance(tank.x, tank.y, target.x, target.y);
      const time = Math.min(
        dist / tank.combat.bulletSpeed,
        COMBAT_CONFIG.maxLeadTime,
      );
      targetX += target.velocity.x * time;
      targetY += target.velocity.y * time;
    }
    return angleBetween(tank.x, tank.y, targetX, targetY);
  }

  /** Satu aksi menembak: 1 peluru, atau beberapa peluru menyebar (Shotgunner = 3). */
  fire(tank) {
    const stats = tank.combat;
    const baseAngle = tank.turretRotation;
    const muzzleDistance =
      tank.radius * tank.visual.barrelLength + COMBAT_CONFIG.muzzleOffset;
    const muzzleX = tank.x + Math.cos(baseAngle) * muzzleDistance;
    const muzzleY = tank.y + Math.sin(baseAngle) * muzzleDistance;

    for (let i = 0; i < stats.bulletCount; i++) {
      const offset = (i - (stats.bulletCount - 1) / 2) * stats.spreadAngle;
      // Peluru diambil dari pool (tanpa alokasi objek baru).
      this.projectiles.spawn(
        tank.id,
        muzzleX,
        muzzleY,
        baseAngle + offset,
        stats,
        tank.color,
      );
    }
    // for (let i = 0; i < stats.bulletCount; i++) {
    //   const offset = (i - (stats.bulletCount - 1) / 2) * stats.spreadAngle;
    //   this.projectiles.add(
    //     new Bullet({
    //       ownerId: tank.id,
    //       x: muzzleX,
    //       y: muzzleY,
    //       angle: baseAngle + offset,
    //       speed: stats.bulletSpeed,
    //       damage: stats.damage,
    //       radius: stats.bulletRadius,
    //       bounces: stats.maxBounces,
    //       lifetime: stats.lifetime,
    //       color: tank.color,
    //     }),
    //   );
    // }

    tank.cooldownTimer = tank.getFireCooldown(); // Rapid Fire memperpendek cooldown sementara; statistik kelas tidak berubah
  }
  /**
   * Dipanggil CollisionSystem saat peluru mengenai tank.
   * HP dikurangi di sini; perubahan status eliminated dilakukan EliminationSystem.
   */
  applyDamage(bullet, tank) {
    if (!tank.alive || tank.isEliminated || bullet.ownerId === tank.id)
      return false;
    const dealt = tank.takeDamage(bullet.damage, bullet.ownerId);
    if (tank.hp !== null && tank.hp <= 0) this.onTankDown?.(tank);
    return dealt > 0;
  }

  /**
   * Damage dari lingkungan (Sudden Death): tanpa peluru dan tanpa killer.
   * Memakai jalur HP dan eliminasi yang sama dengan damage peluru.
   */
  applyEnvironmentDamage(tank, amount) {
    if (!tank.alive || tank.isEliminated) return false;
        const dealt = tank.takeDamage(amount, null, { environment: true });
    if (tank.hp !== null && tank.hp <= 0) this.onTankDown?.(tank);
    return dealt > 0;
  }
}

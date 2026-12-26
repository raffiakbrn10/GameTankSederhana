import { GAME_CONFIG, MOVEMENT_CONFIG } from "../config.js";
import { angleDifference, clamp, rotateTowards } from "../utils/MathUtils.js";

/**
 * Menggerakkan tank berdasarkan tank.moveCommand = { direction: {x, y}, speed?, evade? }.
 * Tidak mengambil keputusan (AIController) dan tidak mengoreksi tabrakan sendiri
 * (CollisionSystem). evade: true berarti bergerak langsung ke arah perintah
 * tanpa menunggu badan berputar (dipakai saat menghindar peluru).
 */
export default class MovementSystem {
  /** @param {import("./CollisionSystem.js").default} collision */
  constructor(collision) {
    this.collision = collision;
  }

  setCommand(tank, command) {
    tank.moveCommand = command;
  }

  stop(tank) {
    tank.moveCommand = null;
    tank.velocity.x = 0;
    tank.velocity.y = 0;
  }

  update(tanks, deltaTime) {
    const dt = Math.min(deltaTime, GAME_CONFIG.MAX_DELTA_TIME);
    for (const tank of tanks) {
      if (tank.alive) this.moveTank(tank, dt);
    }
  }

  moveTank(tank, dt) {
    tank.velocity.x = 0;
    tank.velocity.y = 0;

    const command = tank.moveCommand;
    if (!command || !command.direction) return;

    const { x, y } = command.direction;
    if (Math.hypot(x, y) < 1e-6) return;

    const desiredAngle = Math.atan2(y, x);
    const speed = clamp(command.speed ?? tank.speed, 0, tank.speed);

    // Badan berputar bertahap; laras diatur CombatSystem.
    tank.rotation = rotateTowards(
      tank.rotation,
      desiredAngle,
      MOVEMENT_CONFIG.turnRate * dt,
    );

    let moveAngle;
    let alignment;
    if (command.evade) {
      moveAngle = desiredAngle; // menghindar: langsung ke arah perintah
      alignment = 1;
    } else {
      // Berbelok dulu baru melaju: makin menyimpang arah hadap, makin pelan.
      moveAngle = tank.rotation;
      const misalignment = Math.abs(
        angleDifference(tank.rotation, desiredAngle),
      );
      alignment = clamp(Math.cos(misalignment), 0, 1);
    }

    const dirX = Math.cos(moveAngle);
    const dirY = Math.sin(moveAngle);
    const travel = speed * alignment * dt;

    tank.velocity.x = dirX * speed * alignment;
    tank.velocity.y = dirY * speed * alignment;

    // Langkah kecil agar tidak menembus dinding pada frame panjang.
    const maxStep = Math.max(tank.radius * 0.5, 1);
    const steps = Math.max(1, Math.ceil(travel / maxStep));
    const stepDistance = travel / steps;

    for (let i = 0; i < steps; i++) {
      tank.x += dirX * stepDistance;
      tank.y += dirY * stepDistance;
      this.collision.resolveTankStatic(tank);
    }
  }
}

import { pickPersonality } from "./AIPersonality.js";
import {
  ARENA_CONFIG,
  PLAYER_COLORS,
  POWERUP_CONFIG,
  SIM_CONFIG,
} from "../config.js";
import PowerUpSystem from "./PowerUpSystem.js";
import { createArena } from "./MapGenerator.js";
import MovementSystem from "./MovementSystem.js";
import AIController from "./AIController.js";
import CombatSystem from "./CombatSystem.js";
import ProjectileSystem from "./ProjectileSystem.js";
import CollisionSystem from "./CollisionSystem.js";
import EliminationSystem from "./EliminationSystem.js";
import SuddenDeathSystem from "./SuddenDeathSystem.js";
import WinnerSystem from "./WinnerSystem.js";
import Tank from "../entities/Tank.js";

const NO_ITEMS = [];

/** Inti logika satu pertandingan (tanpa DOM/Canvas). Dipakai GameManager dan simulasi headless. */
export default class MatchSimulation {
  constructor(
    players,
    hooks = {},
    { arena = null, powerUps = POWERUP_CONFIG.enabled } = {},
  ) {
    this.players = players;
    this.hooks = hooks;
    this.matchTime = 0;
    this.state = "RUNNING";
    this.result = null;
    this.winnerSystem = new WinnerSystem();
    this.arena = arena ?? createArena(ARENA_CONFIG); // susunan blok bervariasi tiap pertandingan (mode random)
    this.tanks = this.createTanks();
    this.projectiles = new ProjectileSystem();
    this.ai = new AIController(this.arena);
    this.elimination = new EliminationSystem({
      onEliminated: (record, tank) => this.handleEliminated(record, tank),
    });
    this.elimination.register(this.tanks);
    this.combat = new CombatSystem(this.projectiles, {
      onTankDown: (tank) => this.elimination.eliminate(tank, this.matchTime),
    });
    this.collision = new CollisionSystem(this.arena, {
      onTankHit: (b, t) => this.combat.applyDamage(b, t),
    });
    this.movement = new MovementSystem(this.collision);
    // null = fitur dimatikan: tidak ada spawn, tidak ada acak tambahan, perilaku sama dengan Phase 10.
    this.powerUps = powerUps
      ? new PowerUpSystem(this.arena, {
          onSpawn: (i) => this.hooks.onPowerUpSpawn?.(i),
          onCollect: (i, t) => this.hooks.onPowerUpCollect?.(i, t),
          onExpire: (i) => this.hooks.onPowerUpExpire?.(i),
        })
      : null;
    this.suddenDeath = new SuddenDeathSystem(this.arena, {
      onStart: () => this.hooks.onSuddenDeath?.(),
      onDamage: (t, a) => this.combat.applyEnvironmentDamage(t, a),
      finalRect: this.arena.meta?.safeZone ?? null,
    });
  }
  createTanks() {
        // Personality diacak SEKALI per tank di sini (sebelum AI berjalan), independen antar tank.
    const tanks = this.players.map((p, i) => new Tank(p, { accentColor: PLAYER_COLORS[i % PLAYER_COLORS.length], personality: pickPersonality() }));
    // Data peserta + personality disimpan terpisah dari objek Tank, supaya tetap tersedia untuk Result Screen walau tank sudah dihapus.
    this.roster = this.players.map((p, i) => ({ ...p, personality: tanks[i].personality }));
    const clearance =
      Math.max(...tanks.map((t) => t.radius)) + ARENA_CONFIG.spawnMargin;
    const spawns = this.arena.getSpawnPoints(tanks.length, clearance);
    if (spawns.length < tanks.length)
      throw new Error("Titik spawn tidak cukup untuk seluruh peserta.");
    tanks.forEach((t, i) => {
      t.setPosition(spawns[i].x, spawns[i].y);
      t.faceTowards(this.arena.width / 2, this.arena.height / 2);
    });
    return tanks;
  }
  handleEliminated(record, tank) {
    this.projectiles.removeByOwner(tank.id);
    this.ai.forget(tank.id);
    this.hooks.onEliminated?.(record, tank);
  }
  get finished() {
    return this.state === "FINISHED";
  }
  step(dt) {
    if (this.state === "FINISHED") return;
    this.matchTime += dt;
    this.suddenDeath.update(dt);
    const zone = this.suddenDeath.isZoneActive ? this.suddenDeath.zone : null;
    this.ai.update(
      this.tanks,
      dt,
      this.projectiles.bullets,
      zone,
      this.powerUps ? this.powerUps.items : NO_ITEMS,
    );
    this.movement.update(this.tanks, dt);
    this.collision.resolveTankCollisions(this.tanks);
    // Posisi tank sudah final: perbarui efek, kemunculan, dan pengambilan power-up sebelum menembak (Rapid Fire langsung berlaku).
    this.powerUps?.update(dt, this.tanks, zone, this.suddenDeath.isZoneActive);
    this.combat.update(this.tanks, dt);
    this.projectiles.update(dt);
    this.collision.resolveProjectileCollisions(
      this.projectiles.bullets,
      this.tanks,
    );
    this.suddenDeath.applyZoneDamage(this.tanks, dt);
    this.projectiles.removeInactive();
    this.elimination.update(dt);
    this.hooks.onStep?.(dt);
    if (this.tanks.some((t) => !t.alive))
      this.tanks = this.tanks.filter((t) => t.alive);
    this.checkEnd();
  }

  /**
   * Majukan simulasi selama realDt x speed detik waktu simulasi, dipecah menjadi langkah <= SIM_CONFIG.maxStep
   * agar collision tetap akurat pada 2x/4x. Dipakai GameManager (tampilan) dan runner headless.
   */
  advance(realDt, speed = 1) {
    const simDelta = realDt * speed;
    const steps = Math.max(1, Math.ceil(simDelta / SIM_CONFIG.maxStep));
    const dt = simDelta / steps;
    for (let i = 0; i < steps && this.state !== "FINISHED"; i++) this.step(dt);
  }
  checkEnd() {
    // Hitung tank hidup tanpa membuat array baru tiap langkah.
    let aliveCount = 0;
    let last = null;
    for (const t of this.tanks)
      if (t.alive && !t.isEliminated) {
        aliveCount++;
        last = t;
      }
    if (aliveCount > 1) return;
    const alive = last ? [last] : [];
    this.state = "FINISHED";
    this.result = this.winnerSystem.buildResult({
      players: this.roster,
      alive,
      records: this.elimination.records,
      duration: this.matchTime,
    });
    this.projectiles.clear();
    for (const t of alive) {
      t.moveCommand = null;
      t.attackCommand = null;
      t.velocity.x = 0;
      t.velocity.y = 0;
    }
    this.hooks.onFinished?.(this.result);
  }
  dispose() {
    this.powerUps?.clear();
    for (const t of this.tanks) t.clearEffects();
    this.projectiles.clear();
    this.elimination.clear();
    this.suddenDeath.clear();
  }
}

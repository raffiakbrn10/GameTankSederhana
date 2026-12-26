import { ARENA_CONFIG } from "../config.js";
import Obstacle from "../entities/Obstacle.js";
import { circleIntersectsRect } from "../utils/CollisionUtils.js";
import { distance, shuffle } from "../utils/MathUtils.js";

export default class ArenaManager {
  /**
   * @param {object} config ARENA_CONFIG
   * @param {{ pattern?: number[][] }} options pattern: susunan blok satu kuadran [kolom, baris, lebar, tinggi];
   *   jika kosong dipakai config.obstaclePattern (pola klasik). Pola acak dibuat oleh MapGenerator.
   */
  constructor(config = ARENA_CONFIG, { pattern = null } = {}) {
    this.config = config;
    this.pattern = pattern ?? config.obstaclePattern;
    this.width = config.width;
    this.height = config.height;
    this.gridSize = config.gridSize;
    this.wallThickness = config.wallThickness;
    this.cols = Math.floor(this.width / this.gridSize);
    this.rows = Math.floor(this.height / this.gridSize);
    this.walls = [];
    this.obstacles = [];
    this.solids = []; // dinding + blok (di-cache; jangan diubah dari luar)
    this.meta = null; // info peta acak (preset, seed, safeZone); diisi MapGenerator.createArena
  }

  init() {
    this.walls = this.buildWalls();
    this.obstacles = this.buildObstacles();
    this.solids = [...this.walls, ...this.obstacles];
    return this;
  }

  /** Area bermain di dalam dinding. */
  get playArea() {
    const t = this.wallThickness;
    return {
      x: t,
      y: t,
      width: this.width - 2 * t,
      height: this.height - 2 * t,
    };
  }

  getSolids() {
    return this.solids;
  }

  buildWalls() {
    const { width: w, height: h, wallThickness: t } = this;
    return [
      new Obstacle({ x: 0, y: 0, width: w, height: t, type: "wall" }),
      new Obstacle({ x: 0, y: h - t, width: w, height: t, type: "wall" }),
      new Obstacle({ x: 0, y: t, width: t, height: h - 2 * t, type: "wall" }),
      new Obstacle({
        x: w - t,
        y: t,
        width: t,
        height: h - 2 * t,
        type: "wall",
      }),
    ];
  }

  buildObstacles() {
    const g = this.gridSize;
    const seen = new Set();
    const obstacles = [];

    for (const [col, row, w, h] of this.pattern) {
      const mirroredCol = this.cols - col - w;
      const mirroredRow = this.rows - row - h;
      const variants = [
        [col, row],
        [mirroredCol, row],
        [col, mirroredRow],
        [mirroredCol, mirroredRow],
      ];

      for (const [c, r] of variants) {
        const key = `${c},${r},${w},${h}`;
        if (seen.has(key)) continue;
        seen.add(key);
        obstacles.push(
          new Obstacle({
            x: c * g,
            y: r * g,
            width: w * g,
            height: h * g,
            type: "block",
          }),
        );
      }
    }
    return obstacles;
  }

  /** True jika lingkaran berada penuh di area bermain dan tidak menyentuh dinding/obstacle. */
  isPositionFree(x, y, radius) {
    const area = this.playArea;
    if (
      x - radius < area.x ||
      x + radius > area.x + area.width ||
      y - radius < area.y ||
      y + radius > area.y + area.height
    ) {
      return false;
    }
    for (const solid of this.solids) {
      if (circleIntersectsRect(x, y, radius, solid)) return false;
    }
    return true;
  }

  /**
   * Titik spawn tersebar (farthest-point sampling) di pusat sel grid yang bebas.
   * Mengembalikan kurang dari `count` titik jika arena tidak cukup, jadi pemanggil wajib memeriksa.
   */
  getSpawnPoints(count, clearance) {
    const g = this.gridSize;
    const candidates = [];

    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const x = (col + 0.5) * g;
        const y = (row + 0.5) * g;
        if (this.isPositionFree(x, y, clearance)) candidates.push({ x, y });
      }
    }
    if (candidates.length === 0) return [];

    shuffle(candidates);
    const chosen = [candidates[0]];
    const minSeparation = clearance * 2;

    while (chosen.length < count) {
      let best = null;
      let bestDistance = -1;

      for (const candidate of candidates) {
        let nearest = Infinity;
        for (const point of chosen) {
          nearest = Math.min(
            nearest,
            distance(candidate.x, candidate.y, point.x, point.y),
          );
        }
        if (nearest > bestDistance) {
          bestDistance = nearest;
          best = candidate;
        }
      }

      if (!best || bestDistance < minSeparation) break;
      chosen.push(best);
    }
    return chosen;
  }

  render(ctx) {
    const { colors } = this.config;
    const g = this.gridSize;

    ctx.fillStyle = colors.floor;
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.beginPath();
    for (let x = g; x < this.width; x += g) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
    }
    for (let y = g; y < this.height; y += g) {
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
    }
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    ctx.stroke();

    for (const obstacle of this.obstacles) obstacle.render(ctx);
    for (const wall of this.walls) wall.render(ctx);
  }
}

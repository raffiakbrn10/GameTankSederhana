import { ARENA_CONFIG } from "../config.js";

export default class Obstacle {
  /**
   * @param {{ x: number, y: number, width: number, height: number, type?: "block" | "wall" }} data
   */
  constructor({ x, y, width, height, type = "block" }) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
    this.type = type;
  }

  /** Geometri untuk CollisionSystem pada phase berikutnya. */
  getBounds() {
    return { x: this.x, y: this.y, width: this.width, height: this.height };
  }

  render(ctx) {
    const colors = ARENA_CONFIG.colors;
    const isWall = this.type === "wall";

    ctx.fillStyle = isWall ? colors.wall : colors.block;
    ctx.fillRect(this.x, this.y, this.width, this.height);

    ctx.lineWidth = 2;
    ctx.strokeStyle = isWall ? colors.wallEdge : colors.blockEdge;
    ctx.strokeRect(this.x + 1, this.y + 1, this.width - 2, this.height - 2);

    if (!isWall) {
      ctx.strokeStyle = "rgba(255, 122, 26, 0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(this.x + 6, this.y + 6, this.width - 12, this.height - 12);
    }
  }
}

let nextBulletId = 1;

/**
 * Peluru yang dipakai ulang lewat ObjectPool. Jangan membuat lewat `new Bullet()` di gameplay;
 * gunakan ProjectileSystem.spawn(). reset() mengisi ulang SEMUA field agar state lama tidak terbawa.
 */
export default class Bullet {
  constructor() {
    this.id = 0;
    this.ownerId = null;
    this.x = 0;
    this.y = 0;
    this.prevX = 0; // posisi sebelum langkah terakhir (untuk sweep collision)
    this.prevY = 0;
    this.speed = 1;
    this.vx = 0;
    this.vy = 0;
    this.damage = 0;
    this.radius = 1;
    this.remainingBounces = 0;
    this.lifetime = 0;
    this.age = 0;
    this.active = false;
    this.color = "#fff";
  }

  /** stats: { bulletSpeed, damage, bulletRadius, maxBounces, lifetime } dari getCombatStats(). */
  reset(ownerId, x, y, angle, stats, color) {
    this.id = nextBulletId++; // id numerik unik; tidak pernah dipakai ulang walau objeknya dipakai ulang
    this.ownerId = ownerId;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.speed = stats.bulletSpeed;
    this.vx = Math.cos(angle) * stats.bulletSpeed;
    this.vy = Math.sin(angle) * stats.bulletSpeed;
    this.damage = stats.damage;
    this.radius = stats.bulletRadius;
    this.remainingBounces = stats.maxBounces;
    this.lifetime = stats.lifetime;
    this.age = 0;
    this.active = true;
    this.color = color;
    return this;
  }

  move(dt) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  render(ctx) {
    const ux = this.vx / this.speed;
    const uy = this.vy / this.speed;
    const trail = Math.min(this.radius * 5, 22);

    ctx.save();
    ctx.lineCap = "round";
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = this.radius * 1.4;
    ctx.beginPath();
    ctx.moveTo(this.x - ux * trail, this.y - uy * trail);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = this.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.restore();
  }
}

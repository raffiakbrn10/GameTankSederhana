let nextPowerUpId = 1;
const TAU = Math.PI * 2;

/**
 * Item di arena. Dipakai ulang lewat ObjectPool; jangan dibuat dengan `new` di gameplay.
 * type: "shield" | "repair" | "rapidFire".
 */
export default class PowerUp {
  constructor() {
    this.id = 0;
    this.type = "shield";
    this.x = 0;
    this.y = 0;
    this.radius = 14;
    this.age = 0;
    this.lifetime = 0;
    this.active = false;
    this.color = "#fff";
  }

  reset(type, x, y, radius, lifetime, color) {
    this.id = nextPowerUpId++; // id unik; tidak dipakai ulang walau objeknya dipakai ulang
    this.type = type;
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.age = 0;
    this.lifetime = lifetime;
    this.active = true;
    this.color = color;
    return this;
  }

  get remaining() {
    return Math.max(0, this.lifetime - this.age);
  }

  /** Gambar item: lingkaran berwarna + ikon yang berbeda tiap jenis, berdenyut, dan berkedip saat hampir hilang. */
  render(ctx) {
    const r = this.radius;
    const pulse = 1 + 0.08 * Math.sin(this.age * 5);
    const blink =
      this.remaining < 3 ? 0.35 + 0.65 * Math.abs(Math.sin(this.age * 9)) : 1;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.globalAlpha = blink;

    // cahaya
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.7 * pulse, 0, TAU);
    ctx.fillStyle = this.color;
    ctx.globalAlpha = blink * 0.18;
    ctx.fill();
    ctx.globalAlpha = blink;

    // cakram
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = "#12151a";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = this.color;
    ctx.stroke();

    // cincin berputar
    ctx.save();
    ctx.rotate(this.age * 1.6);
    ctx.setLineDash([5, 7]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // ikon
    ctx.fillStyle = this.color;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    if (this.type === "shield") {
      ctx.moveTo(0, -r * 0.62);
      ctx.lineTo(r * 0.5, -r * 0.38);
      ctx.lineTo(r * 0.44, r * 0.12);
      ctx.quadraticCurveTo(r * 0.3, r * 0.45, 0, r * 0.64);
      ctx.quadraticCurveTo(-r * 0.3, r * 0.45, -r * 0.44, r * 0.12);
      ctx.lineTo(-r * 0.5, -r * 0.38);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === "repair") {
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(0, r * 0.55);
      ctx.moveTo(-r * 0.55, 0);
      ctx.lineTo(r * 0.55, 0);
      ctx.lineWidth = 4;
      ctx.stroke();
    } else {
      ctx.moveTo(r * 0.12, -r * 0.65);
      ctx.lineTo(-r * 0.4, r * 0.05);
      ctx.lineTo(-r * 0.02, r * 0.05);
      ctx.lineTo(-r * 0.14, r * 0.65);
      ctx.lineTo(r * 0.4, -r * 0.1);
      ctx.lineTo(r * 0.02, -r * 0.1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

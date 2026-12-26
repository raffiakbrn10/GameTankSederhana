/**
 * Pool objek generik: objek yang sudah selesai dipakai dikembalikan lalu dipakai ulang,
 * sehingga tidak ada alokasi baru di tengah pertandingan.
 * reset(obj, ...args) dipanggil setiap acquire agar state lama tidak terbawa.
 */
export default class ObjectPool {
  constructor(
    factory,
    { reset = null, initialSize = 0, maxSize = Infinity } = {},
  ) {
    this.factory = factory;
    this.resetFn = reset;
    this.maxSize = maxSize;
    this.free = [];
    this.created = 0; // total objek yang pernah dibuat
    this.reused = 0; // berapa kali objek lama dipakai ulang
    this.inUse = 0;
    for (let i = 0; i < initialSize; i++) this.free.push(this.make());
  }

  make() {
    this.created++;
    const obj = this.factory();
    obj._pooled = true; // true = sedang berada di pool
    return obj;
  }

  acquire(...args) {
    let obj = this.free.pop();
    if (obj) this.reused++;
    else obj = this.make();
    obj._pooled = false;
    this.inUse++;
    this.resetFn?.(obj, ...args);
    return obj;
  }

  /** Aman dipanggil dua kali pada objek yang sama (panggilan kedua diabaikan). */
  release(obj) {
    if (!obj || obj._pooled) return false;
    obj._pooled = true;
    if (this.inUse > 0) this.inUse--;
    if (this.free.length < this.maxSize) this.free.push(obj);
    return true;
  }

  get freeCount() {
    return this.free.length;
  }

  stats() {
    return {
      created: this.created,
      reused: this.reused,
      inUse: this.inUse,
      free: this.free.length,
    };
  }
}

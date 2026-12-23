// Object pool de tamaño fijo: los primeros `count` items están activos.
// kill() hace swap-remove, así que itera de atrás hacia adelante al eliminar.
export class Pool {
  constructor(size, factory) {
    this.items = Array.from({ length: size }, factory);
    this.count = 0;
  }
  get() {
    if (this.count >= this.items.length) return null;
    return this.items[this.count++];
  }
  // Ring-buffer: si está lleno, recicla en rotación uno de los activos (nunca asigna memoria)
  take() {
    if (this.count < this.items.length) return this.items[this.count++];
    this.rr = ((this.rr || 0) + 1) % this.count;
    return this.items[this.rr];
  }
  kill(i) {
    const last = --this.count;
    const t = this.items[i];
    this.items[i] = this.items[last];
    this.items[last] = t;
  }
  clear() { this.count = 0; }
}

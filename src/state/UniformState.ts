/**
 * A named set of float uniforms backed by a single Float32Array.
 *
 * - `data` is what you upload to the GPU (writeBuffer).
 * - Key ORDER in `defaults` MUST match the field order of the WGSL struct.
 * - `subscribe` / `getVersion` follow the contract expected by React's
 *   useSyncExternalStore, so UI can react to changes made anywhere.
 */
export class UniformState<K extends string> {
  readonly data: Float32Array<ArrayBuffer>;
  private readonly index = new Map<K, number>();
  private readonly listeners = new Set<() => void>();

  constructor(defaults: Record<K, number>) {
    const keys = Object.keys(defaults) as K[];
    keys.forEach((key, i) => this.index.set(key, i));
    this.data = new Float32Array(keys.map((key) => defaults[key]));
  }

  get(key: K): number {
    return this.data[this.slot(key)];
  }

  set(key: K, value: number | boolean): void {
    const next = Number(value);
    const i = this.slot(key);
    if (this.data[i] === Math.fround(next)) return; // no change, no notification
    this.data[i] = next;
    this.listeners.forEach((listener) => listener());
  }

  // Arrow properties: stable references, as useSyncExternalStore requires
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private slot(key: K): number {
    const i = this.index.get(key);
    if (i === undefined) throw new Error(`Unknown uniform "${key}"`);
    return i;
  }
}
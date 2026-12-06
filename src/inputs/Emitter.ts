type Handler<T> = (payload: T) => void;

export class Emitter<M extends object> {
  private handlers = new Map<keyof M, Set<Handler<never>>>();

  /** Subscribe. Returns the unsubscribe function. */
  on<K extends keyof M>(type: K, handler: Handler<M[K]>): () => void {
    let set = this.handlers.get(type);
    if (!set) this.handlers.set(type, (set = new Set()));
    set.add(handler as Handler<never>);
    return () => set.delete(handler as Handler<never>);
  }

  emit<K extends keyof M>(type: K, payload: M[K]) {
    this.handlers.get(type)?.forEach((h) => (h as Handler<M[K]>)(payload));
  }

  clear() {
    this.handlers.clear();
  }
}

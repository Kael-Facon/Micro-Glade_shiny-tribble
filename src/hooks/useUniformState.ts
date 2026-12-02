import { useSyncExternalStore } from "react";
import type { UniformState } from "../state/UniformState";

/**
 * Subscribes a component to ONE uniform. It re-renders only when that value
 * changes, no matter who changed it (UI, keyboard shortcut, ...).
 */
export function useUniformValue<K extends string>(
  state: UniformState<K>,
  key: K,
): number {
  return useSyncExternalStore(state.subscribe, () => state.get(key));
}

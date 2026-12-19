import { useEffect, useState, type RefObject } from "react";
import { initWebGPU } from "../engine/initWebGPU";
import { Engine } from "../engine/Engine";
import { createInputHandler } from "../inputs/inputs";
import type { PostProcessState } from "../state/postProcessState";
import type { LightingState } from "../state/lightingState";
import type { ShadowState } from "../state/shadowState";

/**
 * Keeps the canvas pixel size in sync with its container (DPR aware).
 * Declare it BEFORE useEngine so the canvas has its real size at engine creation.
 */
export function useCanvasResize(
  containerRef: RefObject<HTMLElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
) {
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const apply = (rect: DOMRectReadOnly) => {
      const dpr = window.devicePixelRatio || 1;
      // Integer, never 0: a 0-sized GPU texture is a validation error
      const width = Math.max(1, Math.floor(rect.width * dpr));
      const height = Math.max(1, Math.floor(rect.height * dpr));
      // Assigning width/height clears the canvas even when the value is the same
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    };

    apply(container.getBoundingClientRect()); // initial size, synchronously
    const observer = new ResizeObserver(([entry]) => apply(entry.contentRect));
    observer.observe(container);

    return () => observer.disconnect();
  }, [containerRef, canvasRef]);
}

/**
 * Creates the WebGPU engine for the canvas and tears everything down on unmount.
 * Returns an error message if initialisation failed (e.g. no WebGPU).
 */
export function useEngine(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  ppState: PostProcessState,
  lState: LightingState,
  sState: ShadowState,
): string | null {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // `disposed` guards the async gap: the cleanup may run before init resolves
    // (React StrictMode does exactly that in development).
    let disposed = false;
    let engine: Engine | undefined;
    const input = createInputHandler(window, canvas);

    initWebGPU(canvas)
      .then(({ device, context, format }) => {
        if (disposed) {
          device.destroy();
          return;
        }
        engine = new Engine(
          device,
          context,
          format,
          lState,
          sState,
          ppState,
          input,
        );
        engine.start();
      })
      .catch((e: unknown) => {
        if (!disposed) setError(e instanceof Error ? e.message : String(e));
      });

    return () => {
      disposed = true;
      engine?.dispose();
      input.dispose();
    };
  }, [canvasRef, ppState, lState, sState]);

  return error;
}

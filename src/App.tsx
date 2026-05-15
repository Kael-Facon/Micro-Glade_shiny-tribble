import { useEffect, useRef, useState } from "react";
import { initWebGPU } from "./engine/initWebGPU";
import { createRenderer } from "./engine/renderer";
import { canvasStyle, containerStyle } from "./UI/style";
import { PostProcessState } from "./state/postProcessState";
import PanelUI from "./UI/panel";
import { createInputHandler } from "./inputs/inputs";
import { LightingState } from "./state/lightingState";

function resizeCanvas(ctx: HTMLCanvasElement, rect: DOMRect, dpr: number) {
  ctx.width =  rect.width * dpr;
  ctx.height = rect.height * dpr;
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [PPState, setPPState] = useState<PostProcessState>(new PostProcessState());
  const [LState, setLState] = useState<LightingState>(new LightingState());

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    //#region Resize Observer
    const resizeObs = new ResizeObserver(([e]) => {
      // Update Device Pixel Ratio
      const dpr = window.devicePixelRatio || 1;
      resizeCanvas(canvas, e.contentRect, dpr);
    });

    resizeObs.observe(container);
    //#endregion

    const inputHandler = createInputHandler(window, canvas);

    initWebGPU(canvas).then(({ device, context, format }) => {
      createRenderer(device, context, format, LState, PPState, inputHandler);
    });

    return () => resizeObs.disconnect();
  }, [LState, PPState]);

  return (
    <div ref={containerRef} style={{...containerStyle}}>
      <canvas ref={canvasRef} style={{...canvasStyle}}/>
      {PanelUI(PPState)}
    </div>
  );
}

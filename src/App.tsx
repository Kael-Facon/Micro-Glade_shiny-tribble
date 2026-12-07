import { useRef, useState } from "react";
import { canvasStyle, containerStyle } from "./UI/style";
import { createPostProcessState } from "./state/postProcessState";
import { createLightingState } from "./state/lightingState";
import Panel from "./UI/panel";
import { useCanvasResize, useEngine } from "./hooks/useEngine";

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Lazy initialiser: the constructor runs once, and the instance is stable.
  const [ppState] = useState(createPostProcessState());
  const [lState] = useState(createLightingState());

  useCanvasResize(containerRef, canvasRef);
  const error = useEngine(canvasRef, ppState, lState);

  return (
    <div ref={containerRef} style={containerStyle}>
      <canvas ref={canvasRef} style={canvasStyle} />
      <Panel state={ppState} lState={lState}/>
      {error && (
        <p style={{ position: "absolute", bottom: 10, left: 10, margin: 0, color: "crimson", zIndex: 1 }}>
          WebGPU unavailable: {error}
        </p>
      )}
    </div>
  );
}
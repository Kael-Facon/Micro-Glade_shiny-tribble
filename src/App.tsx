import { useRef, useState, useEffect } from "react";
import { canvasStyle, containerStyle } from "./UI/style";
import { createPostProcessState } from "./state/postProcessState";
import { createLightingState } from "./state/lightingState";
import { createShadowState } from "./state/shadowState";
import Panel from "./UI/panel";
import { useCanvasResize, useEngine } from "./hooks/useEngine";

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Lazy initialiser: the constructor runs once, and the instance is stable.
  const [ppState] = useState(createPostProcessState());
  const [lState] = useState(createLightingState());
  const [sState] = useState(createShadowState());

  useCanvasResize(containerRef, canvasRef);
  const error = useEngine(canvasRef, ppState, lState, sState);

  // Hide / Show UI on screen
  const [uiVisible, setUiVisible] = useState(true);

  useEffect(() => {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code !== "KeyH" || e.repeat || e.ctrlKey || e.altKey || e.metaKey) {
      return;
    }

    // Don't hide/show the interface while typing in a control.
    const target = e.target as HTMLElement | null;

    if (
      target?.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")
    ) {
      return;
    }

    e.preventDefault();
    setUiVisible((visible) => !visible);
  };

  window.addEventListener("keydown", onKeyDown);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
  };
}, []);

  return (
    <div ref={containerRef} style={containerStyle}>
      <canvas ref={canvasRef} style={canvasStyle} />

      {/* Top Left Project Name and Description (Mirco-Glade; World Builder)*/}
      <div className={`editor-ui ${uiVisible ? "" : "is-hidden"}`}>
        <header className="app-brand">
          <div className="app-brand__mark" aria-hidden="true">
            ✿
          </div>

          <div>
            <div className="app-brand__name">MICRO-GLADE</div>
            <div className="app-brand__subtitle">WORLD BUILDER</div>
          </div>
        </header>

        <aside className="tool-rail" aria-label="Build tools">
          <div className="tool-rail__label">BUILD</div>

          <div className="tool-rail__item is-active" aria-current="true">
            <span className="tool-rail__icon">▤</span>
            <span>Wall</span>
          </div>
        </aside>

      {/* Top Right Project States and options (World time; Light effects; Post-process; Debug)*/}
        <Panel state={ppState} lState={lState} sState={sState}/>
   
      {/* Bottom Center Project context bar (Current action and shortcuts)*/}
        <div className="context-bar">
          <div className="context-bar__title">
            <span className="context-bar__dot" />
            WALL TOOL
          </div>

          <div className="context-bar__hint">
            <kbd>Click</kbd> Place point
            <kbd>P</kbd> Preview
            <kbd>F / G</kbd> Curvature
            <kbd>H</kbd> Hide / Show interface
          </div>
        </div>
      </div>

      {error && (
        <p
          style={{
            position: "absolute",
            bottom: 10,
            left: 10,
            margin: 0,
            color: "crimson",
            zIndex: 4,
          }}
        >
          WebGPU unavailable: {error}
        </p>
      )}
    </div>
  );
}
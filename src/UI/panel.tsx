import { useState } from "react";
import { panelStyle } from "./style";
import "./panel.css";
import { useUniformValue } from "../hooks/useUniformState";
import type { UniformState } from "../state/UniformState";
import type { PostProcessState } from "../state/postProcessState";

interface ControlProps<K extends string> {
  label: string;
  state: UniformState<K>;
  k: K;
}

function Slider<K extends string>({
  label, state, k, min = 0, max = 10,
}: ControlProps<K> & { min?: number; max?: number }) {
  const value = useUniformValue(state, k);
  return (
    <label className="panel-row panel-row--stacked">
      <span>{label}: {value.toFixed(2)}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={(max - min) / 100}
        value={value}
        onChange={(e) => state.set(k, e.target.valueAsNumber)}
      />
    </label>
  );
}

function Checkbox<K extends string>({ label, state, k }: ControlProps<K>) {
  const value = useUniformValue(state, k);
  return (
    <label className="panel-row panel-row--inline">
      {label}
      <input
        type="checkbox"
        checked={value !== 0}
        onChange={(e) => state.set(k, e.target.checked)}
      />
    </label>
  );
}

export default function Panel({ state }: { state: PostProcessState }) {
  const [collapsed, setCollapsed] = useState(true);
  const balanced = useUniformValue(state, "computeMethod") !== 0;

  return (
    <div style={panelStyle}>
      <button className="toggle-btn" onClick={() => setCollapsed((c) => !c)}>
        {collapsed ? "☰" : "×"}
      </button>

      {!collapsed && (
        <div className="panel-body">
          <Slider label="Refraction depth" state={state} k="refractionDepth" max={1.2} />
          <Slider label="Glass grid size" state={state} k="gridSize" min={10} max={100} />
          <Checkbox label="Balanced Method" state={state} k="computeMethod" />
          {!balanced && (
            <>
              <Slider label="Glass curviness" state={state} k="glassCurviness" min={1} max={20} />
              <Slider label="Glass sharpness" state={state} k="glassSharpness" max={1} />
            </>
          )}
          <h3>Debug Options</h3>
          <Checkbox label="Show Normal-Map" state={state} k="showNormalMap" />
        </div>
      )}
    </div>
  );
}
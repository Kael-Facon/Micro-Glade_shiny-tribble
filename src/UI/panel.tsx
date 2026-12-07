import { useState } from "react";
import { panelStyle } from "./style";
import "./panel.css";
import { useUniformValue } from "../hooks/useUniformState";
import type { UniformState } from "../state/UniformState";
import type { PostProcessState } from "../state/postProcessState";
import { TONE_MAP_NAMES, type LightingState } from "../state/lightingState"; 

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

function Select<K extends string>({
  label, state, k, options,
}: ControlProps<K> & { options: string[] }) {
  const value = useUniformValue(state, k);
  return (
    <label className="panel-row panel-row--inline">
      {label}
      <select
        value={value}
        onChange={(e) => state.set(k, Number(e.target.value))}
      >
        {options.map((name, i) => (
          <option key={name} value={i}>{name}</option>
        ))}
      </select>
    </label>
  );
}

export default function Panel({ state, lState }: { state: PostProcessState, lState: LightingState }) {
  const [collapsed, setCollapsed] = useState(true);
  const balanced = useUniformValue(state, "computeMethod") !== 0;

  return (
    <div style={panelStyle}>
      <button className="toggle-btn" onClick={() => setCollapsed((c) => !c)}>
        {collapsed ? "☰" : "×"}
      </button>

      {!collapsed && (
        <div className="panel-body">
          <h3>Look</h3>
            <Select label="Tone map" state={lState} k="toneMap" options={TONE_MAP_NAMES} />
            <Slider label="Exposure" state={lState} k="exposure" min={0.2} max={3} />
            <Slider label="Specular" state={lState} k="specular" max={3} />
            <Slider label="Shininess" state={lState} k="shininess" min={4} max={128} />
            <Slider label="Rim strength" state={lState} k="rimStrength" max={2} />
            <Slider label="Rim power" state={lState} k="rimPower" min={1} max={8} />
          <h3>Day / Night</h3>
            <Slider label="Time (0 = midnight)" state={lState} k="timeOfDay" max={1} />
            <Slider label="Cycle speed" state={lState} k="daySpeed" max={0.05} />
            <Checkbox label="Auto cycle" state={lState} k="autoCycle" />
          <h3>Glass Post-Process Effect</h3>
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
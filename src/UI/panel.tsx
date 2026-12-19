import { useState } from "react";
// import { panelStyle } from "./style";
import "./panel.css";
import { useUniformValue } from "../hooks/useUniformState";
import type { UniformState } from "../state/UniformState";
import type { PostProcessState } from "../state/postProcessState";
import { TONE_MAP_NAMES, type LightingState } from "../state/lightingState"; 
import type { ShadowState } from "../state/shadowState";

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
    <label className="inspector-control">
      <span className="inspector-control__header">
        <span>{label}</span>
        <span className="inspector-control__value">
          {value.toFixed(2)}
        </span>
      </span>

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
    <label className="inspector-toggle">
      <span>{label}</span>

      <input
        type="checkbox"
        checked={value !== 0}
        onChange={(e) => state.set(k, e.target.checked)}
      />

      <span className="inspector-toggle__track" />
    </label>
  );
}

function Select<K extends string>({
  label, state, k, options,
}: ControlProps<K> & { options: string[] }) {
  const value = useUniformValue(state, k);

  return (
    <label className="inspector-select">
      <span>{label}</span>

      <select
        value={value}
        onChange={(e) => state.set(k, Number(e.target.value))}
      >
        {options.map((name, i) => (
          <option key={name} value={i}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function Panel({ state, lState, sState }: { state: PostProcessState, lState: LightingState, sState: ShadowState }) {
  const [collapsed, setCollapsed] = useState(false);
  const balanced = useUniformValue(state, "computeMethod") !== 0;
  const adaptative = useUniformValue(sState, "adaptative") !== 0;

  return (
  <aside className={`inspector ${collapsed ? "is-collapsed" : ""}`}>
    <header className="inspector__header">
      {!collapsed && (
        <div>
          <span className="inspector__eyebrow">
            ENVIRONMENT
          </span>
          <h2>Scene settings</h2>
          <p>Shape the atmosphere of your world.</p>
        </div>
      )}

      <button
        className="inspector__collapse"
        onClick={() => setCollapsed((c) => !c)}
        aria-label={collapsed ? "Open inspector" : "Collapse inspector"}
        title={collapsed ? "Open settings" : "Collapse settings"}
      >
        {collapsed ? "☷" : "×"}
      </button>
    </header>

    {!collapsed && (
      <div className="inspector__content">
        
        {/* Time of day settings */}
        <details className="inspector-section" open>
          <summary>
            <span>Scene</span>
            <span className="inspector-section__hint">
              Atmosphere
            </span>
          </summary>

          <div className="inspector-section__content">
            <Slider
              label="Time of day"
              state={lState}
              k="timeOfDay"
              max={1}
            />

            <Slider
              label="Cycle speed"
              state={lState}
              k="daySpeed"
              max={0.05}
            />

            <Checkbox
              label="Automatic day cycle"
              state={lState}
              k="autoCycle"
            />
          </div>
        </details>

        {/* Advanced settings */}
        <details className="inspector-advanced">
          <summary>
            <span className="inspector-advanced__icon">
              ⚙
            </span>

            <span className="inspector-advanced__label">
              Advanced settings
              <small>Rendering & diagnostics</small>
            </span>

            <span className="inspector-advanced__badge">
              DEVELOPER
            </span>
          </summary>

          <div className="inspector-advanced__content">

            {/* Advanced Lighting settings */}
            <details className="inspector-section" open>
              <summary>
                <span>Lighting</span>
                <span className="inspector-section__hint">
                  Appearance
                </span>
              </summary>

              <div className="inspector-section__content">
                <Select
                  label="Tone mapping"
                  state={lState}
                  k="toneMap"
                  options={TONE_MAP_NAMES}
                />

                <Slider
                  label="Exposure"
                  state={lState}
                  k="exposure"
                  min={0.2}
                  max={3}
                />

                <Slider
                  label="Specular"
                  state={lState}
                  k="specular"
                  max={3}
                />

                <Slider
                  label="Shininess"
                  state={lState}
                  k="shininess"
                  min={4}
                  max={128}
                />

                <Slider
                  label="Rim strength"
                  state={lState}
                  k="rimStrength"
                  max={2}
                />

                <Slider
                  label="Rim power"
                  state={lState}
                  k="rimPower"
                  min={1}
                  max={8}
                />
              </div>
            </details>
            
            {/* Advanced Shadow settings */}
            <details className="inspector-section">
              <summary>
                <span>Shadows</span>
                <span className="inspector-section__hint">Shadow map</span>
              </summary>

              <div className="inspector-section__content">
                <Checkbox label="Enable shadows" state={sState} k="enabled" />

                <Checkbox label="Adaptive radius" state={sState} k="adaptative" />

                {adaptative && (
                  <Slider
                    label="Radius / distance"
                    state={sState}
                    k="distanceFactor"
                    min={0.5}
                    max={2.5}
                  />
                )}

                <Slider label="Softness (PCF)" state={sState} k="pcfRadius" max={3} />
                <Slider label="Normal bias" state={sState} k="normalBias" max={4} />
                <Slider label="Depth bias" state={sState} k="depthBias" max={0.2} />
              </div>
            </details>

            {/* Advanced Post-processing settings */}
            <details className="inspector-section">
              <summary>
                <span>Effects</span>
                <span className="inspector-section__hint">
                  Post-processing
                </span>
              </summary>

              <div className="inspector-section__content">
                <Slider
                  label="Refraction depth"
                  state={state}
                  k="refractionDepth"
                  max={1.2}
                />

                <Slider
                  label="Glass grid size"
                  state={state}
                  k="gridSize"
                  min={10}
                  max={100}
                />

                <Checkbox
                  label="Balanced method"
                  state={state}
                  k="computeMethod"
                />

                {!balanced && (
                  <>
                    <Slider
                      label="Glass curviness"
                      state={state}
                      k="glassCurviness"
                      min={1}
                      max={20}
                    />

                    <Slider
                      label="Glass sharpness"
                      state={state}
                      k="glassSharpness"
                      max={1}
                    />
                  </>
                )}
              </div>
            </details>

            {/* Advanced Debug settings */}
            <details className="inspector-section">
              <summary>
                <span>Debug</span>
                <span className="inspector-section__hint">
                  Diagnostics
                </span>
              </summary>

              <div className="inspector-section__content">
                <Checkbox
                  label="Show normal map"
                  state={state}
                  k="showNormalMap"
                />
              </div>
            </details>
          
            </div>
          </details>
      </div>
    )}
  </aside>
);
}
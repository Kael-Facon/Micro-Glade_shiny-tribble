import { panelStyle } from "./style";
import type { PostProcessState } from "../state/postProcessState";
import { useState } from "react";

export default function PanelUI(
  PPState: PostProcessState,
) {
  const [collapsed, setCollapsed] = useState(true);

  function buildIcon() {
    return (
        <button
          className="toggle-btn"
          onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? "☰" : "x"}
        </button>
    )
  }

  function buildRange(
    label: string, 
    defaultValue: number,
    callback: (value: number) => void,
    minValue: number = 0,
    maxValue: number = 10,
  ) {
    return (
      <label>
        {label + ": " + defaultValue}
        <input
          type="range"
          min={minValue}
          max={maxValue}
          step={(maxValue - minValue) / 100.}
          defaultValue={defaultValue}
          onChange={e => {callback(e.target.valueAsNumber)}}/>
      </label>
    ) 
  }

  function buildOption(
    label: string,
    defaultValue: number | boolean,
    callback: (value: boolean) => void,
  ) {
    return (
      <label>
        {label}
        <input 
          type="checkbox" 
          defaultChecked={Boolean(defaultValue)} 
          onChange={e => {callback(e.target.checked)}}/>
      </label>
    )
  }

  function buildPanel() {
    return (
      <div>
        {/*buildRange(
            "Post-Process opacity", 
            PPState.opacity, 
            (e) => PPState.setOpacity(e), 0, 1
        <br></br>
        )*/}
        {buildRange(
            "Refraction depth", 
            PPState.refractionDepth, 
            (e) => PPState.setRefractionDepth(e), 0, 1.2
        )}
        <br></br>
        {buildRange(
            "Glass grid size", 
            PPState.gridSize, 
            (e) => PPState.setGridSize(e), 10, 100
        )}
        <br></br>
        {buildOption(
          "Balanced Method",
          PPState.computeMethod,
          (e) => PPState.setGlassComputeMethod(e),
        )}
        <br></br>
        {!PPState.computeMethod &&
          buildRange(
            "Glass curviness", 
            PPState.glassCurviness, 
            (e) => PPState.setGlassCurviness(e), 1, 20
          )
        }
        <br></br>
        {!PPState.computeMethod &&
          buildRange(
              "Glass sharpness", 
              PPState.glassSharpness, 
              (e) => PPState.setGlassSharpness(e), 0, 1
          )
        }
        <h3>Debug Options</h3>
        {buildOption(
          "Show Normal-Map",
          PPState.showNormalMap,
          (e) => PPState.setNormalMap(e),
        )}
      </div>
    )
  }

  return (
    <div style={{...panelStyle}}>
      <div>{buildIcon()}</div>
      <div>{!collapsed && buildPanel()}</div>
    </div>
  )   
}
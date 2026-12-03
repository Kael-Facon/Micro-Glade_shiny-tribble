import { UniformState } from "./UniformState";

// Order MUST match `struct Uniforms` in deffered_lighting.wgsl
export type LightingKey = "display";

export type LightingState = UniformState<LightingKey>;

const LightingDisplay = {
  LIGHTING: 0,
  ALBEDO: 1,
  NORMAL: 2,
  DEPTH: 3,
} as const;

export const createLightingState = (): LightingState =>
  new UniformState<LightingKey>({
    display: LightingDisplay.LIGHTING,
  });

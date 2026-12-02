import { UniformState } from "./UniformState";

// Order MUST match `struct Uniforms` in deffered_lighting.wgsl
export type LightingKey = "display";

export type LightingState = UniformState<LightingKey>;

export const createLightingState = (): LightingState =>
  new UniformState<LightingKey>({
    display: 2,
  });

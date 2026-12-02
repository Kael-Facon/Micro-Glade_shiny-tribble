import { UniformState } from "./UniformState";

// Order MUST match `struct Uniforms` in pp.wgsl
export type PostProcessKey =
  | "opacity"
  | "gridSize"
  | "refractionDepth"
  | "glassCurviness"
  | "glassSharpness"
  | "showNormalMap"
  | "computeMethod";

export type PostProcessState = UniformState<PostProcessKey>;

export const createPostProcessState = (): PostProcessState =>
  new UniformState<PostProcessKey>({
    opacity: 1,
    gridSize: 50,
    refractionDepth: 0, // .05
    glassCurviness: 8,
    glassSharpness: 0.25,
    showNormalMap: 0,
    computeMethod: 0,
  });

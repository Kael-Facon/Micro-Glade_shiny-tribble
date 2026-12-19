import { UniformState } from "./UniformState";

// CPU-only: these values are packed manually in computeShadow(),
// so the key order does not need to match any WGSL struct.
export type ShadowKey =
  | "enabled"
  | "adaptative" // fit the radius to the camera distance
  | "distanceFactor" // radius = camera distance * factor (when adaptive)
  | "normalBias" // in shadow texels
  | "pcfRadius" // in shadow texels
  | "depthBias"; // in world units

export type ShadowState = UniformState<ShadowKey>;

export const createShadowState = (): ShadowState =>
  new UniformState<ShadowKey>({
    enabled: 1,
    adaptative: 1,
    distanceFactor: 1.2,
    normalBias: 1.5,
    pcfRadius: 1,
    depthBias: 0.03,
  });

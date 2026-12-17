import { UniformState } from "./UniformState";

// Order MUST match `struct Uniforms` in deffered_lighting.wgsl
export type LightingKey =
  | "display"
  | "toneMap"
  | "exposure"
  | "specular"
  | "shininess"
  | "rimStrength"
  | "rimPower"
  | "timeOfDay" // [0; 1) => 0 : midnight, 0,25 : morning, 0,5 : high noon, 0.75 : sunset
  | "daySpeed"
  | "autoCycle";
/*
  | "rimColor";
  | "ambientColor"
  | "lightColor"
  | "lightDirection";
  */

export type LightingState = UniformState<LightingKey>;

const LightingDisplay = {
  LIGHTING: 0,
  ALBEDO: 1,
  NORMAL: 2,
  DEPTH: 3,
  SHADOW: 4,
} as const;

export const ToneMap = {
  CLAMP: 0,
  REINHARD: 1,
  ACES: 2,
  FAERY: 3,
} as const;

export const TONE_MAP_NAMES = ["Clamp", "Reinhard", "ACES", "Faery"];

export const createLightingState = (): LightingState =>
  new UniformState<LightingKey>({
    display: LightingDisplay.LIGHTING,
    toneMap: ToneMap.FAERY,
    exposure: 1,
    specular: 1,
    shininess: 48,
    rimStrength: 0.6,
    rimPower: 3,
    timeOfDay: 0.4, // late morning
    daySpeed: 0.01, // cycles per second (0.01 = 100 s per day)
    autoCycle: 1,
  });

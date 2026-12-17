import { vec3 } from "wgpu-matrix";
import type { LightFrame } from "../engine/FrameContext";

const TAU = Math.PI * 2;

const SUN_INTENSITY = 1.8;
const MOON_COLOR = [0.5, 0.6, 1.0];
const MOON_INTENSITY = 0.27;
const SUN_LOW_COLOR = [1.0, 0.55, 0.3]; // near the horizon
const SUN_HIGH_COLOR = [1.0, 0.95, 0.85]; // high in the sky

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Same as WGSL smoothstep (edge0 < edge1)
function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * Light state for a time of day.
 * t: 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset.
 *
 * Packed layout (4 x vec4, MUST match `struct Light` in deffered_lighting.wgsl):
 *   [ 0.. 3] sun_dir     (xyz, unused)
 *   [ 4.. 7] sun_color   (rgb, unused)   unscaled, for the sun disc
 *   [ 8..11] light_dir   (xyz, isMoon)   active light (sun or moon)
 *   [12..15] light_color (rgb, unused)   linear, intensity included
 */
export function computeLight(t: number): LightFrame {
  const angle = (t - 0.25) * TAU;
  const sunDir = vec3.normalize(
    vec3.create(Math.cos(angle), Math.sin(angle), 0.3),
  );
  const e = sunDir[1]; // sun elevation

  const warmth = smoothstep(0, 0.5, e);
  const sunColor = SUN_LOW_COLOR.map((low, i) =>
    mix(low, SUN_HIGH_COLOR[i], warmth),
  );

  const isMoon = e < 0;
  const lightDir = isMoon ? vec3.negate(sunDir) : sunDir;
  const lightColor = isMoon
    ? MOON_COLOR.map((c) => c * MOON_INTENSITY * smoothstep(0, 0.2, -e))
    : sunColor.map((c) => c * SUN_INTENSITY * smoothstep(0, 0.2, e));

  const data = new Float32Array([
    ...sunDir,
    0,
    ...sunColor,
    0,
    ...lightDir,
    isMoon ? 1 : 0,
    ...lightColor,
    0,
  ]);

  return { lightDir, isMoon, data };
}

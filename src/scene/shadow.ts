import { mat4, vec3, type Vec3 } from "wgpu-matrix";
import type { ShadowFrame } from "../engine/FrameContext";
import type { ShadowState } from "../state/shadowState";

export const SHADOW_MAP_SIZE = 2048;
// Radius (world units) of the sphere around the camera target covered by the map.
const FIXED_RADIUS = 35; // used when "adaptative" shadows are off
const MIN_RADIUS = 10;
const MAX_RADIUS = 64;
// How far in front of the sphere (toward the light) casters are still drawn.
const CASTER_MARGIN = 30;

const ORIGIN = vec3.create(0, 0, 0);
const WORLD_UP = vec3.create(0, 1, 0);

/**
 * Rounds a wanted radius UP to the next step of a geometric series
 * (MIN_RADIUS * sqrt(2)^n). The radius, hence the texel size, only changes
 * at a few distances, so the texel snapping stays stable in between.
 */
function quantizeRadius(wanted: number): number {
  const clamped = Math.min(Math.max(wanted, MIN_RADIUS), MAX_RADIUS);
  const steps = Math.ceil(Math.log2(clamped / MIN_RADIUS) * 2 - 1e-6);
  return Math.min(MIN_RADIUS * 2 ** (steps / 2), MAX_RADIUS);
}

/**
 * Orthographic light camera fitted to a sphere around `center`.
 *
 * Anti-shimmer: the light ORIENTATION is fixed (it only depends on lightDir),
 * and the frustum is slid in whole shadow-map texels. A static object therefore
 * always lands on the same texels while the camera moves.
 */
export function computeShadow(
  lightDir: Vec3,
  center: Vec3,
  cameraDistance: number,
  s: ShadowState,
  mapSize = SHADOW_MAP_SIZE,
): ShadowFrame {
  const radius = s.get("adaptative")
    ? quantizeRadius(cameraDistance * s.get("distanceFactor"))
    : FIXED_RADIUS;
  const margin = Math.max(CASTER_MARGIN, radius);

  // View matrix looking along -lightDir. Its position is irrelevant for an
  // orthographic camera, so we anchor it at the world origin (stable grid).
  const view = mat4.lookAt(lightDir, ORIGIN, WORLD_UP);

  // Where the sphere center sits in light space
  const centerLS = vec3.transformMat4(center, view);

  // Snap the frustum center to the texel grid
  const texel = (2 * radius) / mapSize;
  const cx = Math.floor(centerLS[0] / texel) * texel;
  const cy = Math.floor(centerLS[1] / texel) * texel;

  // Light space looks down -Z: the sphere spans [-z - r, -z + r] in depth.
  // Extend `near` toward the light so casters outside the sphere still count.
  const near = -centerLS[2] - radius - margin;
  const far = -centerLS[2] + radius;
  const depthRange = far - near; // = 2 * radius - margin

  const proj = mat4.ortho(
    cx - radius,
    cx + radius,
    cy - radius,
    cy + radius,
    near,
    far,
  );

  const viewProj = mat4.multiply(proj, view);

  // Uniform layout (MUST match `struct Shadow` in deffered_lighting.wgsl):
  //   [0..15]  lightViewProj
  //   [16..19] params = (texel world size, normal bias, pcf radius, depth bias)
  //   [20..23] falgs = (enabled, 0, 0, 0)
  const data = new Float32Array(24);
  data.set(viewProj, 0);
  data.set(
    [
      texel,
      s.get("normalBias"),
      s.get("pcfRadius"),
      s.get("depthBias") / depthRange, // world units -> depth units
    ],
    16,
  );
  data.set([s.get("enabled"), 0, 0, 0], 20);

  return { viewProj, data };
}

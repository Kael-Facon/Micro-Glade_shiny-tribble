import { mat4, vec3, type Vec3 } from "wgpu-matrix";
import type { ShadowFrame } from "../engine/FrameContext";

export const SHADOW_MAP_SIZE = 2048;
/** Radius (world units) of the sphere around the camera target covered by the map. */
export const SHADOW_RADIUS = 35;
/** How far in front of the sphere (toward the light) casters are still drawn. */
const CASTER_MARGIN = 30;

const ORIGIN = vec3.create(0, 0, 0);
const WORLD_UP = vec3.create(0, 1, 0);

/** Depth range of the light frustum, in world units (see near/far below). */
export const SHADOW_DEPTH_RANGE = 2 * SHADOW_RADIUS + CASTER_MARGIN;

// Tuning values (step 7 can expose them in the panel)
const SHADOW_NORMAL_BIAS = 1.5; // normal offset, in shadow texels
const SHADOW_PCF_RADIUS = 1.0; // PCF kernel spacing, in shadow texels
const SHADOW_DEPTH_BIAS = 0.0003; // in 0..1 depth units (~3 cm with a 100-unit range)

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
  radius = SHADOW_RADIUS,
  mapSize = SHADOW_MAP_SIZE,
): ShadowFrame {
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
  const near = -centerLS[2] - radius - CASTER_MARGIN;
  const far = -centerLS[2] + radius;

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
  const data = new Float32Array(20);
  data.set(viewProj, 0);
  data.set(
    [texel, SHADOW_NORMAL_BIAS, SHADOW_PCF_RADIUS, SHADOW_DEPTH_BIAS],
    16,
  );

  return { viewProj, data };
}

import type { FrameContext } from "./FrameContext.js";
import { vec3, vec4, type Vec3 } from "wgpu-matrix";

// Use webgpu-matrix library for matrix operations
// Convert a screen position into a world-space position
// by intersecting its camera ray with the ground plane.
export function screenToGround(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  screenX: number,
  screenY: number,
  frame: FrameContext,
): Vec3 | null {
  const rect =
    "getBoundingClientRect" in canvas
      ? canvas.getBoundingClientRect()
      : { width: canvas.width, height: canvas.height };

  if (rect.width === 0 || rect.height === 0) {
    return null;
  }

  // Convert canvas coordinates into normalized device coordinates.
  const ndcX = (screenX / rect.width) * 2 - 1;
  const ndcY = 1 - (screenY / rect.height) * 2;

  const { invProj, invView } = frame.camera;

  // Unproject a point from clip space into world space.
  const unproject = (depth: number): Vec3 | null => {
    const cameraPoint = vec4.transformMat4([ndcX, ndcY, depth, 1], invProj);

    if (Math.abs(cameraPoint[3]) < 1e-8) {
      return null;
    }

    vec4.divScalar(cameraPoint, cameraPoint[3], cameraPoint);

    const worldPoint = vec4.transformMat4(cameraPoint, invView);

    if (Math.abs(worldPoint[3]) < 1e-8) {
      return null;
    }

    vec4.divScalar(worldPoint, worldPoint[3], worldPoint);

    return vec3.create(worldPoint[0], worldPoint[1], worldPoint[2]);
  };

  // WebGPU uses a depth range from 0 to 1.
  const near = unproject(0);

  const far = unproject(1);

  if (!near || !far) {
    return null;
  }

  // Calculate the ray direction.
  const direction: Vec3 = vec3.subtract(far, near);

  // Intersect the ray with the ground plane (y = 0).
  if (Math.abs(direction[1]) < 1e-8) {
    return null;
  }

  const t = -near[1] / direction[1];

  if (t < 0) {
    return null;
  }

  return vec3.add(near, vec3.scale(direction, t), vec3.create());
}

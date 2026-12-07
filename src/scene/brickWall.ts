import { mat4, vec3, type Mat4, type Vec3 } from "wgpu-matrix";
import { cubeVertexArray, cubeVertexCount } from "../geometry/simple_cube";

const FLOATS_PER_MAT4 = 16;
const UP = vec3.create(0, 1, 0);

/** Unit direction from a to b, or undefined if it cannot be computed. */
function computeDirection(
  a: Vec3 | undefined,
  b: Vec3 | undefined,
): Vec3 | undefined {
  if (!a || !b) return undefined;

  const delta = vec3.sub(b, a);
  const len = vec3.length(delta);
  if (len === 0 || Number.isNaN(len)) return undefined;

  // Explicit dst: its type (Float32Array) drives the return type
  return vec3.mulScalar(delta, 1 / len, vec3.create());
}

/** Cubic Bezier through De Casteljau's algorithm. */
function cubicBezier(a: Vec3, b: Vec3, c: Vec3, d: Vec3, t: number): Vec3 {
  const ab = vec3.lerp(a, b, t);
  const bc = vec3.lerp(b, c, t);
  const cd = vec3.lerp(c, d, t);
  return vec3.lerp(vec3.lerp(ab, bc, t), vec3.lerp(bc, cd, t), t);
}

export class Spline {
  points: Vec3[];
  distances: number[] = [0];
  length: number = 0;
  // Handle length as a fraction of the segment length (was hardcoded to 0.33)
  curvature: number = 0.33;

  constructor(points: Vec3[]) {
    this.points = points;
    this.computeLength();
  }

  computeLength(): number {
    this.distances = [0];
    this.length = 0;

    for (let i = 1; i < this.points.length; i++) {
      this.length += vec3.distance(this.points[i - 1], this.points[i]);
      this.distances.push(this.length);
    }

    return this.length;
  }

  /** Position on the curve at the given distance from its start. */
  getPositionAt(dist: number): Vec3 {
    if (dist >= this.length) {
      console.log(`Invalid Distance (${dist}) in function 'getPositionAt'`);
      return vec3.create();
    }

    let index = 0;
    while (this.distances[index + 1] < dist) index++;

    const [prevDir, currDir, nextDir] = this.computeTangentsAt(index);

    const segmentLen = this.distances[index + 1] - this.distances[index];
    const t = (dist - this.distances[index]) / segmentLen;

    // Smoothed tangents at both ends of the segment
    const startTangent = vec3.mulScalar(vec3.add(prevDir, currDir), 0.5);
    const endTangent = vec3.mulScalar(vec3.add(currDir, nextDir), 0.5);

    // Bezier control points
    const handle = segmentLen * this.curvature;
    const a = this.points[index];
    const d = this.points[index + 1];
    const b = vec3.addScaled(a, startTangent, handle);
    const c = vec3.addScaled(d, endTangent, -handle);

    return cubicBezier(a, b, c, d, t);
  }

  /** Directions of segments [index-1 -> index], [index -> index+1], [index+1 -> index+2]. */
  computeTangentsAt(index: number): [Vec3, Vec3, Vec3] {
    const A = this.points[index - 1];
    const B = this.points[index + 0];
    const C = this.points[index + 1];
    const D = this.points[index + 2];

    const AB = computeDirection(A, B);
    const BC = computeDirection(B, C);
    const CD = computeDirection(C, D);

    if (!BC) {
      console.error(`Cannot find point at index ${index}`);
      const v = vec3.create(0, 1, 0);
      return [v, v, v];
    }

    return [AB ?? BC, BC, CD ?? BC];
  }

  getModelMatrixAt(dist: number): Mat4 {
    if (dist > this.length || dist < 0) {
      console.log(`Invalid Distance (${dist}) in function 'getModelMatrixAt'`);
      return mat4.identity();
    }

    const position = this.getPositionAt(dist);
    const previous = this.getPositionAt(dist - 0.01);
    const direction = vec3.normalize(vec3.sub(position, previous));

    const translated = mat4.translate(mat4.identity(), position);
    return mat4.axisRotate(
      translated,
      UP,
      Math.PI / 2 + Math.atan2(direction[0], direction[2]),
    );
  }
}

/** Pure data: describes the wall and produces instance matrices. No GPU code here. */
export class BrickWall {
  private readonly wallheight: number = 1.3;
  private readonly brickWidth: number = 0.2;
  private readonly brickHeight: number = 0.2;
  private readonly brickLength: number = 0.4;
  private readonly brickPadding: number = 0.02;

  readonly points: Vec3[];
  readonly geometry: Float32Array<ArrayBuffer> = cubeVertexArray;
  readonly vertexCount: number = cubeVertexCount;
  readonly spline: Spline;
  readonly maxBuildDistance: number = 20.0;

  // Preview data: recomputed every frame change
  // Preview cache
  previewInstanceData?: Float32Array<ArrayBuffer>;
  private previewSpline?: Spline;
  private previewBaseVersion = -1;
  private previewEndpoint?: Vec3;

  /** Changes whenever the preview instance data changes. */
  previewVersion = 0;

  // Reusable CPU-side preview buffer.
  // Its length represents capacity, not the number of active instances.
  private previewData = new Float32Array(0);

  // Exact-length view of the active preview data.
  private previewResult = new Float32Array(0);

  // Reusable matrix scratch space.
  private previewBrickSize = vec3.create(
    this.brickLength,
    this.brickHeight,
    this.brickWidth,
  );

  private previewBrickMatrix = mat4.create();
  private previewScaledMatrix = mat4.create();

  instanceMatrices: Mat4[] = [];
  /** Incremented on every change, so consumers can tell when to re-upload. */
  version: number = 0;

  constructor(points: Vec3[]) {
    this.points = points;
    this.spline = new Spline(points);
    this.rebuild();
  }

  addWallPart(point: Vec3) {
    const last = this.points[this.points.length - 1];
    if (last && vec3.equalsApproximately(last, point)) return; // Skip duplicates

    // Check max distance from the wall to avoid previewing when the cursor is too far away
    const distance = vec3.distance(point, last);
    if (distance > this.maxBuildDistance) return;

    this.points.push(point);
    this.spline.computeLength();
    this.rebuild();
  }

  adjustCurvature(delta: number) {
    this.spline.curvature += delta;
    this.rebuild();
  }

  /** Recomputes every brick and marks the wall as changed. */
  private rebuild() {
    this.computeInstances();
    this.version++;
  }

  private computeInstances(): void {
    this.instanceMatrices = [];
    const len = this.spline.length;
    const step = (this.brickLength + this.brickPadding) / 2;
    const brickSize = vec3.create(
      this.brickLength,
      this.brickHeight,
      this.brickWidth,
    );
    const rowHeight = this.brickHeight + this.brickPadding;

    for (let slot = 0; slot * step < len; slot++) {
      // Create Saw-like pattern
      const modelMatrix = this.spline.getModelMatrixAt(slot * step);

      for (let row = slot % 2; row * rowHeight < this.wallheight; row += 2) {
        const brick = mat4.translate(modelMatrix, [0, row * rowHeight, 0]);
        this.instanceMatrices.push(mat4.scale(brick, brickSize));
      }
    }
  }

  /** One mat4 (16 floats) per brick, ready to upload. */
  getInstanceData(): Float32Array<ArrayBuffer> {
    const out = new Float32Array(
      this.instanceMatrices.length * FLOATS_PER_MAT4,
    );
    this.instanceMatrices.forEach((m, i) => out.set(m, i * FLOATS_PER_MAT4));
    return out;
  }

  /** Updates the endpoint of a temporary two-point or three-point wall. */
  setEndPoint(point: Vec3) {
    if (this.points.length !== 2) {
      throw new Error("setEndPoint is only valid for a two-point preview wall");
    }

    if (vec3.equalsApproximately(this.points[1], point)) return;

    this.points[1] = vec3.clone(point);
    this.spline.computeLength();
    this.rebuild();
  }

  /**
   * Generates only the preview bricks affected by appending an endpoint.
   *
   * The final committed segment changes its tangent when a new endpoint
   * is added. Earlier segments remain unchanged.
   */
  getPreviewInstanceData(endpoint: Vec3): Float32Array<ArrayBuffer> {
    const pointCount = this.points.length;

    if (pointCount === 0) {
      return this.clearPreview();
    }

    const lastPoint = this.points[pointCount - 1];
    const finalSegmentLength = vec3.distance(lastPoint, endpoint);

    if (
      finalSegmentLength < 1e-4 ||
      finalSegmentLength > this.maxBuildDistance
    ) {
      return this.clearPreview();
    }

    // Rebuild the preview spline only when the committed wall changes.
    if (!this.previewSpline || this.previewBaseVersion !== this.version) {
      const previewPoints = [...this.points, vec3.clone(endpoint)];

      this.previewSpline = new Spline(previewPoints);
      this.previewSpline.curvature = this.spline.curvature;

      this.previewBaseVersion = this.version;
      this.previewEndpoint = undefined;
    }

    // No work if the cursor hasn't moved.
    if (
      this.previewEndpoint &&
      vec3.equalsApproximately(this.previewEndpoint, endpoint)
    ) {
      return this.previewResult;
    }

    // Reuse the endpoint vector instead of cloning it every frame.
    if (!this.previewEndpoint) {
      this.previewEndpoint = vec3.clone(endpoint);
    } else {
      this.previewEndpoint[0] = endpoint[0];
      this.previewEndpoint[1] = endpoint[1];
      this.previewEndpoint[2] = endpoint[2];
    }

    const spline = this.previewSpline!;

    spline.points[pointCount] = this.previewEndpoint;

    spline.distances[pointCount] = this.spline.length + finalSegmentLength;

    spline.length = this.spline.length + finalSegmentLength;

    // Only the final committed segment and the new segment are affected.
    const affectedStartDistance =
      pointCount >= 2 ? this.spline.distances[pointCount - 2] : 0;

    const step = (this.brickLength + this.brickPadding) / 2;
    const rowHeight = this.brickHeight + this.brickPadding;

    const firstSlot = Math.max(
      0,
      Math.ceil(affectedStartDistance / step - 1e-8),
    );

    let outputOffset = 0;

    // Generate only the affected suffix.
    for (let slot = firstSlot; slot * step < spline.length; slot++) {
      const modelMatrix = spline.getModelMatrixAt(slot * step);

      for (let row = slot % 2; row * rowHeight < this.wallheight; row += 2) {
        this.ensurePreviewCapacity(outputOffset + 16);

        // Reuse scratch matrices instead of allocating new ones.
        mat4.translate(
          modelMatrix,
          [0, row * rowHeight, 0],
          this.previewBrickMatrix,
        );

        mat4.scale(
          this.previewBrickMatrix,
          this.previewBrickSize,
          this.previewScaledMatrix,
        );

        // Write directly into the reusable Float32Array.
        this.previewData.set(this.previewScaledMatrix, outputOffset);

        outputOffset += 16;
      }
    }

    // Create a lightweight view with exactly the active number of floats.
    this.previewResult = this.previewData.subarray(0, outputOffset);

    this.previewVersion++;

    return this.previewResult;
  }

  private clearPreview(): Float32Array<ArrayBuffer> {
    if (this.previewResult.length > 0) {
      this.previewResult = new Float32Array(0);
      this.previewEndpoint = undefined;
      this.previewVersion++;
    }

    return this.previewResult;
  }

  private ensurePreviewCapacity(requiredFloats: number) {
    if (this.previewData.length >= requiredFloats) return;

    let capacity = Math.max(64, this.previewData.length);

    // TODO : Exponential growth is better for performance, but it can lead to excessive memory usage for large walls.
    /*
    while (capacity < requiredFloats) {
      // capacity *= 2;
    }
      */

    // Ensure 64 bit alignment
    if (capacity < requiredFloats) {
      capacity = (requiredFloats / 64 + (requiredFloats % 64 ? 1 : 0)) * 64;
    }

    const next = new Float32Array(capacity);

    // Preserve the currently active data.
    next.set(this.previewResult);

    this.previewData = next;
  }
}

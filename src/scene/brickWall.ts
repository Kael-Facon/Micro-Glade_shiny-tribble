/*
import { mat4, type Mat4 } from "wgpu-matrix";
import { Point, PointOps, Vector, VectorOps } from "../math/points"
import { cubeVertexArray, cubeVertexCount } from "../geometry/simple_cube";

function computeDirection(
    A: Point | undefined, 
    B: Point | undefined
): Vector | undefined {
    if (!A || !B) return undefined

    if (A.equal(B)) return undefined;

    const direction = VectorOps.substract(B, A);
    direction.normalize();

    if (direction.isNaN()) return undefined;

    return direction;
}

class Spline {
    points: Point[];
    distances: number[] = [0];
    length: number = 0;
    curvature: number = 0.25;

    constructor(points: Point[]) {
        this.points = points;
        this.computeLength()
    }

    computeLength(): number{
        if (this.points.length < 1)
            return 0;

        this.distances = [0];
        this.length = 0;

        let index = 0;
        let curr = this.points[index];
        let next = this.points[index + 1];
        while (next) {
            this.length += PointOps.substract(curr, next).norm();;
            this.distances.push(this.length);

            index++;
            curr = next;
            next = this.points[index + 1]; 
        }

        return this.length;
    }

    getDirectionAt(dist: number): Point {
        if (dist >= this.length) {// || dist < 0) {
            console.log(`Invalid Distance (${dist}) in function 'getDirectionAt'`);
            return new Point();
        }

        let index = 0;
        while (this.distances[index + 1] < dist) index++;

        const directions = this.computeDirectionAt(index);

        const normalzedDist = (dist - this.distances[index]) / (this.distances[index + 1] - this.distances[index]);
        const segmentLen =  (this.distances[index + 1] - this.distances[index]);

        // Compute position 
        // Bezier Curve DeCasteljau method
        const directionAB = VectorOps.add(directions[0], directions[1]); 
        const directionCD = VectorOps.add(directions[1], directions[2]);
        directionAB.multilpy(0.5); directionCD.multilpy(0.5);

        const pointA = this.points[index];
        const pointB = PointOps.add(pointA, PointOps.multiply(directionAB, segmentLen * 0.33));
        const pointD = this.points[index + 1];
        const pointC = PointOps.add(pointD, PointOps.multiply(directionCD, segmentLen * -0.33));

        const a = PointOps.lerp(pointA, pointB, normalzedDist);
        const b = PointOps.lerp(pointB, pointC, normalzedDist);
        const c = PointOps.lerp(pointC, pointD, normalzedDist);
        const d = PointOps.lerp(a, b, normalzedDist);
        const e = PointOps.lerp(b, c, normalzedDist);
        const f = PointOps.lerp(d, e, normalzedDist);

        
        // Compute Direction
        // const factorAB = 1. - normalzedDist;
        // const factorCD = normalzedDist;
// 
        // directions[0].multilpy(factorAB * 0.5);
        // directions[2].multilpy(factorCD * 0.5);
// 
        // directions[1].add(directions[0]);
        // directions[1].add(directions[2]);
        // directions[1].normalize()
// 
        // directions[1].multilpy((dist - this.distances[index]));
        

        return f;
    }

    computeDirectionAt(index: number): Vector[] {
        const A = this.points[index - 1];
        const B = this.points[index + 0];
        const C = this.points[index + 1];
        const D = this.points[index + 2];

        const AB = computeDirection(A, B);
        const BC = computeDirection(B, C);
        const CD = computeDirection(C, D);

        if (!BC || BC.isNaN()) {
            console.error(`Cannot find point at index ${index}`);
            const v = new Vector(0., 1., 0.,);
            return [v, v, v];
        }

        return [
            AB? AB : BC,
            BC,
            CD? CD : BC
        ]
    }

    getModelMatrixAt(
        dist: number,
    ): Mat4 {
        const id = mat4.identity();

        if (dist > this.length || dist < 0) {
            console.log(`Invalid Distance (${dist}) in function 'getDirectionAt'`);
            return id;
        }

        let index = 0;
        while (this.distances[index + 1] < dist) index++;

        const position_min = this.getDirectionAt(dist - 0.01);
        const position  = this.getDirectionAt(dist);

        let view = mat4.translate(
            id,
            position.getValues() 
        );

        const direction = VectorOps.substract(position, position_min);
        direction.normalize();
        view = mat4.axisRotate(
            view, 
            [0, 1, 0],
            Math.PI / 2 +
            Math.atan2(direction.x, direction.z),
        )
        
        return view;
    }
}

export class BrickWall {
    points: Point[];
    geometry: Float32Array<ArrayBuffer>;
    displacement: Mat4[];
    vertexCount: number;

    wallheight: number = 1.3;
    brickWidth: number = 0.2;
    brickHeight: number = 0.2;
    brickLength: number = 0.4;
    brickPadding: number = 0.02;

    spline: Spline;

    vertexBuffer: GPUBuffer | undefined;
    instanceBuffer: GPUBuffer | undefined;

    changed: boolean = true;

    constructor(points: Point[]) {
        this.points = points;

        this.displacement = [];
        this.geometry = cubeVertexArray;
        this.vertexCount = cubeVertexCount;

        this.spline = new Spline(points);

        this.computeWallGeomSpline();
    }

    addWallPart(point: Point) {
        if (this.points[this.points.length - 1].equal(point))
            return; /// Skip

        this.points.push(point);
        this.spline.computeLength();

        this.changed = true;
    }

    computeWallGeom(): void {
        const len = this.points.length;
        this.displacement = [];
        for (let i = 0; i < len; i ++) {
            this.displacement.push(...(this.computeModelView(i)));
        }
    }

    computeModelView(index: number): Mat4[] {
        // const id = mat4.identity(); 
        // Brick Constants
        const brickIntSize = [
            this.brickLength, 
            this.brickHeight, 
            this.brickWidth,
        ];
        const brickExtSize = [
            this.brickLength + this.brickPadding, 
            this.brickHeight + this.brickPadding, 
            this.brickWidth +  this.brickPadding,
        ];
        
        // Compute offset brick views for all bricks in this part of the wall
        const posOrigin = this.points[index];
        let direction = new Point(1., 0., 0.);
        let dist = 0.5;

        let nextPosOrigin = this.points[index + 1];
        // No Next Point for wall compute direction from previous
        if (!nextPosOrigin) {
            nextPosOrigin = this.points[index - 1];
            direction = PointOps.substract(posOrigin, nextPosOrigin);
        }
        // Else compute direction to next point and distance
        else {
            direction = PointOps.substract(nextPosOrigin, posOrigin);
            dist = direction.norm();
        }
        
        direction.normalize();

        const brickViews = [];
        for (let i = 0; i * brickExtSize[1] < this.wallheight; i ++) {
        for (let j = 0; j * brickExtSize[0] < dist; j ++) { // Need to compute wall length from index -1
            brickViews.push(BrickWall.computeBrickView(
                posOrigin, 
                direction, 
                i,
                j,
                brickExtSize,
                brickIntSize,
            ));
        }}

        return brickViews;
    }

    static computeBrickView(
        posOrigin: Point, 
        direction: Point, 
        i: number,
        j: number,
        brickExtSize: number[],
        brickIntSize: number[],
    ) {
        const id = mat4.identity();

        let view = mat4.translate(
            id, 
            PointOps.add_(
                posOrigin, 
                [
                    direction.x * (j + (i % 2) / 2.) * brickExtSize[0], // Jigsaw brick disposition 
                    i * brickExtSize[1], // Building wall height
                    direction.z * (j + (i % 2) / 2.) * brickExtSize[0]
                ]
            )
        );

        view = mat4.axisRotate(
            view, 
            [0, 1, 0],
            Math.PI / 2 +
            Math.atan2(direction.x, direction.z),
        )

        return mat4.scale(view, brickIntSize);
    }

    computeWallGeomSpline(): void {
        this.displacement = [];
        const len = this.spline.length; 
        const step = (this.brickLength + this.brickPadding) / 2.;
        const brickIntSize = [
            this.brickLength, 
            this.brickHeight, 
            this.brickWidth,
        ];
        const brickExtSize = [
            this.brickLength + this.brickPadding, 
            this.brickHeight + this.brickPadding, 
            this.brickWidth + this.brickPadding,
        ];

        for (let dist = 0; dist * step < len; dist++) {
            // Create Saw-like pattern
            const modelMatrix = this.spline.getModelMatrixAt(dist * step);//, brickIntSize);
            
            for (let h = dist % 2; h *  brickExtSize[1] < this.wallheight; h += 2) {
                const brick = mat4.translate(modelMatrix, [0., h * brickExtSize[1], 0.]);
                
                this.displacement.push(mat4.scale(brick, brickIntSize));
            }
        }
    }

    getModelView(): Float32Array<ArrayBuffer> {
        const matrixFloatCount = 4 * 4 * 4;
        const mvs = new Float32Array(matrixFloatCount * this.displacement.length);// * 36);

        const len = this.displacement.length;
        for (let i = 0; i < len; i++) {
            mvs.set(this.displacement[i], i * matrixFloatCount / 4);
        }

        return mvs;
    }
}
*/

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
  readonly points: Vec3[];
  readonly geometry: Float32Array<ArrayBuffer> = cubeVertexArray;
  readonly vertexCount: number = cubeVertexCount;
  readonly spline: Spline;

  instanceMatrices: Mat4[] = [];
  /** Incremented on every change, so consumers can tell when to re-upload. */
  version: number = 0;

  wallheight: number = 1.3;
  brickWidth: number = 0.2;
  brickHeight: number = 0.2;
  brickLength: number = 0.4;
  brickPadding: number = 0.02;

  constructor(points: Vec3[]) {
    this.points = points;
    this.spline = new Spline(points);
    this.rebuild();
  }

  addWallPart(point: Vec3) {
    const last = this.points[this.points.length - 1];
    if (last && vec3.equalsApproximately(last, point)) return; // Skip duplicates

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

  /** Updates the endpoint of a temporary two-point wall. */
  setEndPoint(point: Vec3) {
    if (this.points.length !== 2) {
      throw new Error("setEndPoint is only valid for a two-point preview wall");
    }

    if (vec3.equalsApproximately(this.points[1], point)) return;

    this.points[1] = vec3.clone(point);
    this.spline.computeLength();
    this.rebuild();
  }
}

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

        /*
        // Compute Direction
        const factorAB = 1. - normalzedDist;
        const factorCD = normalzedDist;

        directions[0].multilpy(factorAB * 0.5);
        directions[2].multilpy(factorCD * 0.5);

        directions[1].add(directions[0]);
        directions[1].add(directions[2]);
        directions[1].normalize()

        directions[1].multilpy((dist - this.distances[index]));
        */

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

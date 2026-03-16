import { mat4, type Mat4 } from "wgpu-matrix";
import { Point, PointOps } from "../math/points"
import { cubeVertexArray, cubeVertexCount } from "../geometry/simple_cube";

/* Enums
export const AppMode = {
    Default : 0,
    Pan    : 1,
    Rotate  : 2,
}
export type AppMode = (typeof AppMode)[keyof typeof AppMode];
*/


export class BrickWall {
    points: Point[];
    geometry: Float32Array<ArrayBuffer>;
    displacement: Mat4[];
    vertexCount: number;

    wallheight: number = 1.;
    brickWidth: number = 0.2;
    brickHeight: number = 0.2;
    brickLength: number = 0.4;

    vertexBuffer: GPUBuffer | undefined;
    instanceBuffer: GPUBuffer | undefined;

    changed: boolean = true;

    constructor(points: Point[]) {
        this.points = points;

        this.displacement = [];
        this.geometry = cubeVertexArray;
        this.vertexCount = cubeVertexCount;

        this.computeWallGeom();
    }

    addWallPart(point: Point) {
        this.points.push(point);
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
        const id = mat4.identity(); 
        // Brick Constants
        const brickPadding = 0.02;
        const brickIntSize = [
            this.brickLength, 
            this.brickHeight, 
            this.brickWidth,
        ];
        const brickExtSize = [
            this.brickLength + brickPadding, 
            this.brickHeight + brickPadding, 
            this.brickWidth + brickPadding,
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

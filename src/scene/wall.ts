import { Point, PointOps, Vector, VectorOps } from "../math/points"

/* Enums
export const AppMode = {
    Default : 0,
    Pan    : 1,
    Rotate  : 2,
}
export type AppMode = (typeof AppMode)[keyof typeof AppMode];
*/

export class WallDescriptor {
    points: Point[] = [];
    directions: Point[] = [];

    constructor(points: Point[]) {
        const len = points.length;
        for (let i = 0; i < len; i++) {
            this.addPoint(points[i]);
        }
    }
     
    addPoint(p: Point) {
        this.points.push(p);

        if (this.points.length > 1) {
            const len = this.points.length;
            this.directions.push(
                PointOps.substract(
                    this.points[len - 1],
                    this.points[len - 2],
                )
            );
        }
    }
};

const wallPartVertexCount = 18;
export class Wall {
    points: Point[];
    geometry: Float32Array<ArrayBuffer>;
    vertexCount: number;
    height: number = 1.;

    constructor(descriptor: WallDescriptor) {
        this.points = descriptor.points;
        this.vertexCount = 0;
        this.geometry = new Float32Array(
            wallPartVertexCount * this.points.length * 8
        );

        this.buildWallAngles();
    }

    buildWallGeom(): void {
        const len = this.points.length;
        for (let i = 1; i < len; i ++) {
            this.buildWallPart(i);
        }
    }

    addWallPart(p: Point): void {
        this.points.push(p);

        if (this.points.length < 2)
            return;

        const newGeom = new Float32Array(
            (this.vertexCount + wallPartVertexCount) * 8
        );
        newGeom.set(this.geometry);
        this.geometry = newGeom;
        this.buildWallPart(this.points.length - 1);
    }

    buildWallPart(index: number): void {
        this.geometry.set(
            this.buildWallPartGeom(
                this.points[index - 1],
                this.points[index],
            ),
            this.vertexCount * 8
        );
        this.vertexCount += wallPartVertexCount;
    }

    buildWallPartGeom(p1: Point, p2: Point): number[] {
        const width = .5;
        const offsetXZ = VectorOps.orthogonal(PointOps.substract(p2, p1));
        offsetXZ.multilpy(width / 2.);
        const offsetY = new Point(0., this.height, 0.);

        return [
            ...buildQuad(
                PointOps.add(p1, offsetXZ),
                PointOps.add(p2, offsetXZ),
                PointOps.add(PointOps.add(p1, offsetY), offsetXZ),
                PointOps.add(PointOps.add(p2, offsetY), offsetXZ),
            ),
            ...buildQuad(
                PointOps.substract(p2, offsetXZ),
                PointOps.substract(p1, offsetXZ),
                PointOps.substract(PointOps.add(p2, offsetY), offsetXZ),
                PointOps.substract(PointOps.add(p1, offsetY), offsetXZ),
            ),
            ...buildQuad(
                PointOps.add(PointOps.add(p1, offsetY), offsetXZ),
                PointOps.add(PointOps.add(p2, offsetY), offsetXZ),
                PointOps.substract(PointOps.add(p1, offsetY), offsetXZ),
                PointOps.substract(PointOps.add(p2, offsetY), offsetXZ),
            ),
        ];
    }

    buildWallAngles(): void {
        const len = this.points.length;
        if (len < 2)
            return;

        this.vertexCount = 0;
        this.geometry = new Float32Array(wallPartVertexCount * this.points.length * 8);

        let prev: Point;
        let curr: Point;
        let next: Point;
        let prevSquare: wallSquare | undefined = undefined;
        for (let i = 0; i < len; i++) {
            prev = this.points[i - 1];
            curr = this.points[i + 0];
            next = this.points[i + 1];

            if (prev == undefined) { console.log("First"); continue; }
            if (next == undefined) { console.log("Last"); continue; }

            const v1 = VectorOps.substract(curr, prev);
            const v2 = VectorOps.substract(curr, next);
            v1.normalize(); v2.normalize();

            let tangente: Vector = VectorOps.add(v1, v2);
            if (tangente.norm() == 0.)
                tangente = VectorOps.orthogonal(v2);
            else
                tangente.normalize();

            if (prevSquare == undefined)
                prevSquare = computeSquare(prev, tangente);
            
            const currSquare = computeSquare(curr, tangente);
            
            this.addWallGeom(buildWallPart(prevSquare, currSquare));

            prevSquare = currSquare;
        } 
    }

    addWallGeom(geom: number[]) {
        this.geometry.set(
            geom,
            this.vertexCount * 8
        );
        this.vertexCount += wallPartVertexCount;
    }
}

interface wallSquare {
    bottomLeft: Point;
    bottomRight: Point;
    upperLeft: Point;
    upperRight: Point;
}

function computeSquare(
    p: Point, 
    t: Vector
): wallSquare {
    const width = .5;
    const height = 1.;

    const offsetXZ = VectorOps.multiply(t, width / 2.);
    const offsetY = new Point(0., height, 0.);

    const bottomLeft = PointOps.add(p, offsetXZ);
    const bottomRight = PointOps.substract(p, offsetXZ);
    const upperLeft = PointOps.add(bottomLeft, offsetY);
    const upperRight = PointOps.add(bottomRight, offsetY);

    return {
        bottomLeft,
        bottomRight,
        upperLeft,
        upperRight
    };
}

function buildWallPart(
    ws1: wallSquare,
    ws2: wallSquare,
): number[] {
    return [
        ...buildQuad(
            ws1.bottomLeft,
            ws2.bottomLeft,
            ws1.upperLeft,
            ws2.upperLeft,
        ),
        ...buildQuad(
            ws2.bottomRight,
            ws1.bottomRight,
            ws2.upperRight,
            ws1.upperRight,
        ),
        ...buildQuad(
            ws1.upperLeft,
            ws2.upperLeft,
            ws1.upperRight,
            ws2.upperRight,
        ),
    ];
}

function buildQuad(
    bl: Point,
    br: Point,
    ul: Point,
    ur: Point,
): number[] {
    const normal = VectorOps.orthogonal(
        VectorOps.substract(bl, br),
        VectorOps.substract(br, ul)
    ).getValues();

    console.log(normal);

    return [
        // Vertex Pos + Padding, Normal + padding
        ...bl.getValues(), 1., ...normal, 1.,
        ...br.getValues(), 1., ...normal, 1.,
        ...ul.getValues(), 1., ...normal, 1.,

        ...br.getValues(), 1., ...normal, 1.,
        ...ur.getValues(), 1., ...normal, 1.,
        ...ul.getValues(), 1., ...normal, 1.,
    ];
}
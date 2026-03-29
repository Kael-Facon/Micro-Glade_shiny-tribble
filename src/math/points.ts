export class Point {
    x: number;
    y: number;
    z: number;

    constructor();
    constructor(x: number);
    constructor(x: number, y: number, z: number);
    
    constructor(x?: number, y?: number, z?: number) {
        x = x ? x: 0.;
        y = y ? y: 0.;
        z = z ? z: 0.;

        this.x = x;
        this.y = y;
        this.z = z;
    }

    equal(p: Point): boolean {
        return (
            this.x == p.x &&
            this.y == p.y &&
            this.z == p.z
        );
    }

    isNaN(): boolean {
        return (
            isNaN(this.x) ||
            isNaN(this.y) || 
            isNaN(this.z)
        );
    }

    add(p: Point)
    {
        this.x += p.x;
        this.y += p.y;
        this.z += p.z;
    }

    substract(p: Point) {
        this.x -= p.x;
        this.y -= p.y;
        this.z -= p.z;
    }

    multilpy(a: number) {
        this.x *= a;
        this.y *= a;
        this.z *= a;
    }

    norm(): number {
        return Math.sqrt(
            this.x * this.x +
            this.y * this.y +
            this.z * this.z
        );
    }

    normalize() {
        const norm = VectorOps.norm(this);
        this.x /= norm;
        this.y /= norm;
        this.z /= norm;
    }

    getValues() : number[] {
        return [this.x, this.y, this.z];
    }
}

export class PointOps {
    static add(p1: Point, p2: Point): Point {
        const p = new Point();
        p.x = p1.x + p2.x;
        p.y = p1.y + p2.y;
        p.z = p1.z + p2.z;

        return p;
    }

    static add_(p1: Point, p2: number[]): number[] {
        if (p2.length != 3) {
            console.log(`Points Operation invalid, given array was ${p2} but should have contained 3 values`);
            return [];
        }
        return [
            p1.x + p2[0],
            p1.y + p2[1],
            p1.z + p2[2],
        ];
    }

    static substract(p1: Point, p2: Point): Point {
        const p = new Point();
        p.x = p1.x - p2.x;
        p.y = p1.y - p2.y;
        p.z = p1.z - p2.z;

        return p;
    }

    static multiply(p: Point, a: number): Point {
        const np = new Point();
        np.x = p.x * a;
        np.y = p.y * a;
        np.z = p.z * a;

        return np;
    }

    static dot(v1: Vector, v2: Vector): number {
        return (
            v1.x * v2.x +
            v1.y * v2.y +
            v1.z * v2.z
        );
    }

    static norm(v: Vector): number {
        return Math.sqrt(
            v.x * v.x +
            v.y * v.y +
            v.z * v.z
        );
    }

    static normalized(v: Vector): Vector {
        const norm = VectorOps.norm(v);
        return new Vector(
            v.x / norm,
            v.y / norm,
            v.z / norm,
        );
    }

    static cross(v1: Point, v2: Point): Vector {
        return new Vector(
            v1.y * v2.z - v1.z * v2.y,
            v1.z * v2.x - v1.x * v2.z,
            v1.x * v2.y - v1.y * v2.x,
        );
    }

    static orthogonal(v1: Vector): Vector;
    static orthogonal(v1: Vector, v2: Vector): Vector;

    static orthogonal(v1: Vector, v2?: Vector): Vector {
        const up = v2 ? VectorOps.normalized(v2) : new Vector(0., 1., 0.);
        if (v1.x == 0 && v1.y == 0) {
            up.x = 1.; up.y = 0.;
        }

        return VectorOps.normalized(VectorOps.cross(v1, up));
    }

    static lerp(p1: Point, p2: Point, t: number): Point {
        return new Point(
            p1.x + (p2.x - p1.x) * t,
            p1.y + (p2.y - p1.y) * t,
            p1.z + (p2.z - p1.z) * t,
        );
    }
}

export class Vector extends Point {}
export class VectorOps extends PointOps {}

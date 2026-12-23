import type { BrickWall } from "./brickWall";

export interface TerrainOptions {
  size: number;
  spacing: number;
}

const FLOATS_PER_VERTEX = 6; // Position (3) + Normal (3)
const POSITION_OFFSET = 0;
const NORMAL_OFFSET = 3;

const WALL_FLATTEN_RADIUS = 0.35;
const WALL_BLEND_RADIUS = 1.5;
const WALL_SAMPLE_SPACING = 0.25;

interface WallPoint {
  x: number;
  z: number;
}

interface WallSegment {
  a: WallPoint;
  b: WallPoint;
}

interface ClosestWallPoint {
  x: number;
  z: number;
  distance: number;
}

// Procedural terrain represented by a static indexed heightfield.
// Geometry is generated on the CPU and can later be uploaded to the GPU.
export class Terrain {
  readonly size: number;
  readonly spacing: number;
  readonly resolution: number;

  vertices: Float32Array;
  indices: Uint32Array;

  // Incremented whenever the terrain geometry updates
  version = 0;

  private readonly baseHeights: Float32Array;
  private lastWall: BrickWall | undefined;
  private lastWallVersion = -1;

  constructor(
    options: TerrainOptions = {
      size: 200,
      spacing: 0.5,
    },
  ) {
    this.size = options.size;
    this.spacing = options.spacing;
    this.resolution = Math.round(this.size / this.spacing) + 1;

    const vertexCount = this.resolution * this.resolution;

    this.vertices = new Float32Array(vertexCount * FLOATS_PER_VERTEX);

    this.indices = new Uint32Array(
      (this.resolution - 1) * (this.resolution - 1) * 6,
    );

    this.baseHeights = new Float32Array(vertexCount);

    this.generate();
  }

  /**
   * Generates the terrain vertices and triangle indices.
   */
  private generate() {
    const halfSize = this.size * 0.5;
    const count = this.resolution;

    // Generate vertices
    for (let z = 0; z < count; z++) {
      for (let x = 0; x < count; x++) {
        const worldX = x * this.spacing - halfSize;
        const worldZ = z * this.spacing - halfSize;

        const height = this.heightAt(worldX, worldZ);
        // const normal = this.computeNormal(worldX, worldZ);
        const vertexIndex = z * count + x;
        const index = vertexIndex * FLOATS_PER_VERTEX;

        this.baseHeights[vertexIndex] = height;

        this.vertices.set(
          [worldX, height, worldZ, 0, 1, 0], //normal[0], normal[1], normal[2]],
          index,
        );
      }
    }

    // Generate indexed triangles
    let indexOffset = 0;

    for (let z = 0; z < count - 1; z++) {
      for (let x = 0; x < count - 1; x++) {
        const a = z * count + x;
        const b = a + 1;
        const c = a + count;
        const d = c + 1;

        // Counter-clockwise when viewed from above
        this.indices[indexOffset++] = a;
        this.indices[indexOffset++] = c;
        this.indices[indexOffset++] = b;

        this.indices[indexOffset++] = b;
        this.indices[indexOffset++] = c;
        this.indices[indexOffset++] = d;
      }
    }

    this.recalculateNormals();
  }

  // Rebuilds the terrain deformation only when the wall changes
  // Return true when the terrain geometry has been modified
  updateFromWall(wall: BrickWall | undefined): boolean {
    // TODO remove to test behavior
    // return false;

    if (
      wall === this.lastWall &&
      (wall?.version ?? -1) === this.lastWallVersion
    )
      return false;

    console.log(
      "Terrain update:",
      wall?.version,
      "Segments:",
      wall ? this.buildWallSegments(wall).length : 0,
    );

    // Might not be needed
    // Restore the original terrain before applying the new deformation.
    for (let i = 0; i < this.baseHeights.length; i++) {
      const offset = i * FLOATS_PER_VERTEX;
      this.vertices[offset + 1] = this.baseHeights[i];
    }

    if (wall && wall.spline.points.length >= 2 && wall.spline.length > 0) {
      this.deformAlongWall(wall);
    }

    this.recalculateNormals();

    this.lastWall = wall;
    this.lastWallVersion = wall?.version ?? -1;

    this.version++;
    return true;
  }

  private deformAlongWall(wall: BrickWall) {
    // 1. Convert the spline into small line segments.
    const segments = this.buildWallSegments(wall);

    if (segments.length === 0) return;

    const halfSize = this.size * 0.5;

    // 2. Visit every terrain vertex.
    for (let z = 0; z < this.resolution; z++) {
      for (let x = 0; x < this.resolution; x++) {
        const vertexIndex = z * this.resolution + x;
        const vertexOffset = vertexIndex * FLOATS_PER_VERTEX;

        const worldX = x * this.spacing - halfSize;
        const worldZ = z * this.spacing - halfSize;

        // 3. Find the closest position on the wall.
        const closestPoint = this.findClosestWallPoint(
          worldX,
          worldZ,
          segments,
        );

        if (!closestPoint) continue;

        // 4. Calculate how strongly the wall affects this vertex.
        const influence = this.calculateWallInfluence(closestPoint.distance);

        if (influence <= 0) continue;

        // 5. Calculate the target terrain height.
        // Wall base sits at y=0 for now
        const targetHeight = 0; //this.heightAt(closestPoint.x, closestPoint.z);

        // 6. Blend the original height towards the target.
        const originalHeight = this.baseHeights[vertexIndex];

        const deformedHeight =
          originalHeight + (targetHeight - originalHeight) * influence;

        this.vertices[vertexOffset + 1] = deformedHeight;
      }
    }
  }

  private buildWallSegments(wall: BrickWall): WallSegment[] {
    const spline = wall.spline;
    const samples: WallPoint[] = [];

    for (
      let distance = 0;
      distance < spline.length;
      distance += WALL_SAMPLE_SPACING
    ) {
      const position = spline.getPositionAt(distance);

      samples.push({
        x: position[0],
        z: position[2],
      });
    }

    // Add the exact endpoint.
    const endpoint = spline.points[spline.points.length - 1];

    samples.push({
      x: endpoint[0],
      z: endpoint[2],
    });

    // Convert consecutive samples into segments.
    const segments: WallSegment[] = [];

    for (let i = 0; i < samples.length - 1; i++) {
      segments.push({
        a: samples[i],
        b: samples[i + 1],
      });
    }

    return segments;
  }

  private findClosestWallPoint(
    x: number,
    z: number,
    segments: WallSegment[],
  ): ClosestWallPoint | null {
    let closestPoint: ClosestWallPoint | null = null;
    let minDistanceSquared = WALL_BLEND_RADIUS * WALL_BLEND_RADIUS;

    for (const segment of segments) {
      const dx = segment.b.x - segment.a.x;
      const dz = segment.b.z - segment.a.z;

      const lengthSquared = dx * dx + dz * dz;

      if (lengthSquared < 1e-8) continue;

      // Project the terrain vertex onto the segment.
      const t =
        ((x - segment.a.x) * dx + (z - segment.a.z) * dz) / lengthSquared;

      // Clamp projection to the segment.
      const clampedT = Math.max(0, Math.min(1, t));

      const closestX = segment.a.x + dx * clampedT;
      const closestZ = segment.a.z + dz * clampedT;

      const distanceX = x - closestX;
      const distanceZ = z - closestZ;

      const distanceSquared = distanceX * distanceX + distanceZ * distanceZ;

      if (distanceSquared < minDistanceSquared) {
        minDistanceSquared = distanceSquared;

        closestPoint = {
          x: closestX,
          z: closestZ,
          distance: Math.sqrt(distanceSquared),
        };
      }
    }

    return closestPoint;
  }

  private calculateWallInfluence(distance: number): number {
    return 1 - smoothstep(WALL_FLATTEN_RADIUS, WALL_BLEND_RADIUS, distance);
  }

  /**
   * Recalculates normals from the current, potentially deformed heights.
   */
  private recalculateNormals() {
    const count = this.resolution;

    for (let z = 0; z < count; z++) {
      for (let x = 0; x < count; x++) {
        const leftX = Math.max(0, x - 1);
        const rightX = Math.min(count - 1, x + 1);
        const backZ = Math.max(0, z - 1);
        const frontZ = Math.min(count - 1, z + 1);

        const leftHeight = this.getVertexHeight(leftX, z);
        const rightHeight = this.getVertexHeight(rightX, z);
        const backHeight = this.getVertexHeight(x, backZ);
        const frontHeight = this.getVertexHeight(x, frontZ);

        const dx = (rightX - leftX) * this.spacing;
        const dz = (frontZ - backZ) * this.spacing;

        const nx = (leftHeight - rightHeight) / dx;
        const ny = 1;
        const nz = (backHeight - frontHeight) / dz;

        const length = Math.sqrt(nx * nx + ny * ny + nz * nz);

        const vertexIndex = z * count + x;
        const offset = vertexIndex * FLOATS_PER_VERTEX;

        this.vertices[offset + NORMAL_OFFSET] = nx / length;
        this.vertices[offset + NORMAL_OFFSET + 1] = ny / length;
        this.vertices[offset + NORMAL_OFFSET + 2] = nz / length;
      }
    }
  }

  private getVertexHeight(x: number, z: number): number {
    const offset = (z * this.resolution + x) * FLOATS_PER_VERTEX;
    return this.vertices[offset + POSITION_OFFSET + 1];
  }

  /**
   * Calculates terrain elevation using procedural FBM noise.
   */
  heightAt(x: number, z: number): number {
    return fbm(x, z) * 0.5 - 0.25;
  }
}

// --------------------------------------------------
// Procedural noise
// Port of the original rayMarcher.wgsl noise functions
// --------------------------------------------------

function hash(x: number, z: number): number {
  return fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453);
}

function fract(value: number): number {
  return value - Math.floor(value);
}

function noise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);

  const fx = fract(x);
  const fz = fract(z);

  // Smooth interpolation
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash(ix, iz);
  const b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1);
  const d = hash(ix + 1, iz + 1);

  const ab = a + (b - a) * ux;
  const cd = c + (d - c) * ux;

  return ab + (cd - ab) * uz;
}

function fbm(x: number, z: number): number {
  let value = -0.5;
  let amplitude = 2.0;
  let frequency = 0.125;

  for (let i = 0; i < 5; i++) {
    value += amplitude * noise(x * frequency, z * frequency);

    frequency *= 2.0;
    amplitude *= 0.25;
  }

  return value;
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

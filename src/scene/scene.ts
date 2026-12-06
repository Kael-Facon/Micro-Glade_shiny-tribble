import type { BrickWall } from "./brickWall";
import { Object } from "./object";

export class Scene {
  brickWall: BrickWall | undefined;

  previewEnabled = true;
  previewInstanceData: Float32Array<ArrayBuffer> = new Float32Array(0);
  previewVersion = 0;

  objects: Object[];
  mergeObjects: Object | null;
  changed: boolean = false;

  constructor() {
    this.objects = [];
    this.mergeObjects = null;
  }

  add(object: Object) {
    this.objects.push(object);
    this.changed = true;
  }

  mergeGeometry(): void {
    if (!this.changed) return;

    const geometry: number[] = [];
    let vertexCount = 0;

    for (let i = 0; i < this.objects.length; i++) {
      // Apply Transform Matrix to geometry
      geometry.push(...this.objects[i].geometry);
      vertexCount += this.objects[i].vertexCount;
    }

    this.mergeObjects = new Object(geometry, vertexCount);
  }

  getGeometry(): Object[] {
    if (this.mergeObjects) return [this.mergeObjects];

    return this.objects;
  }
}

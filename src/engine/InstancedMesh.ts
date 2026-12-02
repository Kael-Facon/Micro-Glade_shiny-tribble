import { createVertexBuffer, writeBuffer } from "./gpuUtils";

const FLOATS_PER_INSTANCE = 16; // one mat4

/**
 * GPU side of an instanced mesh: one shared vertex buffer + a per-instance
 * matrix buffer that only grows when needed (no destroy/recreate on each edit).
 */
export class InstancedMesh {
  readonly vertexCount: number;
  instanceCount = 0;

  private readonly device: GPUDevice;
  private readonly vertexBuffer: GPUBuffer;
  private instanceBuffer: GPUBuffer | undefined;
  private capacityBytes = 0;

  constructor(
    device: GPUDevice,
    geometry: Float32Array<ArrayBuffer>,
    vertexCount: number,
  ) {
    this.device = device;
    this.vertexCount = vertexCount;
    this.vertexBuffer = createVertexBuffer(
      device,
      geometry,
      "Instanced mesh vertices",
    );
  }

  /** Uploads one mat4 (16 floats) per instance. */
  updateInstances(data: Float32Array<ArrayBuffer>) {
    this.instanceCount = data.length / FLOATS_PER_INSTANCE;
    if (data.byteLength === 0) return;

    if (!this.instanceBuffer || data.byteLength > this.capacityBytes) {
      this.instanceBuffer?.destroy();
      this.capacityBytes = data.byteLength * 2; // headroom for growth
      this.instanceBuffer = this.device.createBuffer({
        label: "Instanced mesh instances",
        size: this.capacityBytes,
        usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      });
    }
    writeBuffer(this.device, this.instanceBuffer, 0, data);
  }

  draw(pass: GPURenderPassEncoder) {
    if (!this.instanceBuffer || this.instanceCount === 0) return;
    pass.setVertexBuffer(0, this.vertexBuffer);
    pass.setVertexBuffer(1, this.instanceBuffer);
    pass.draw(this.vertexCount, this.instanceCount);
  }

  destroy() {
    this.vertexBuffer.destroy();
    this.instanceBuffer?.destroy();
    this.instanceBuffer = undefined;
  }
}

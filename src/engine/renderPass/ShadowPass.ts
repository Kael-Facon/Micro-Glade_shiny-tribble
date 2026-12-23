import shader from "../../shaders/shadow.wgsl";
import type { Scene } from "../../scene/scene";
import {
  instanceMatrixOffset0,
  instanceMatrixOffset1,
  instanceMatrixOffset2,
  instanceMatrixOffset3,
  instanceMatrixSize,
  vertexPositionOffset,
  vertexSize,
} from "../../scene/object";
import ShadowMap from "../buffers/ShadowMap";
import type { FrameContext } from "../FrameContext";
import { InstancedMesh } from "../InstancedMesh";
import { MAT4_BYTES, writeBuffer } from "../gpuUtils";
import RenderPass from "./RenderPass";
import { Terrain } from "../../scene/terrain";

/** Depth-only pass: renders every shadow caster from the light's point of view. */
export class ShadowPass extends RenderPass {
  private readonly scene: Scene;
  private readonly shadowMap: ShadowMap;
  private readonly uniformBuffer: GPUBuffer;
  private readonly bindGroup: GPUBindGroup;

  // --- TODO Merge all data to send it in one go to the GPU
  // --- and reuse it with the various pass / shaders
  // Terrain data
  private readonly terrainVertexBuffer: GPUBuffer;
  private readonly terrainIndexBuffer: GPUBuffer;
  private readonly terrainIndexCount: number;
  private readonly terrainInstanceBuffer: GPUBuffer;

  private readonly terrain: Terrain;
  private readonly terrainShadowVertices: Float32Array<ArrayBuffer>;
  private uploadedTerrainVersion = -1;

  // Wall data
  private wallMesh: InstancedMesh | undefined;
  private wallVersion = -1;

  constructor(
    device: GPUDevice,
    scene: Scene,
    shadowMap: ShadowMap,
    terrain: Terrain,
  ) {
    const module = device.createShaderModule({
      label: "Shadow Shader Module",
      code: shader,
    });

    const pipeline = device.createRenderPipeline({
      label: "Shadow Pipeline (depth only)",
      layout: "auto",

      vertex: {
        module,
        entryPoint: "vs_main",
        buffers: [
          {
            arrayStride: vertexSize,
            // Only the position is needed (the normal is skipped)
            attributes: [
              {
                shaderLocation: 0,
                offset: vertexPositionOffset,
                format: "float32x3",
              },
            ],
          },
          {
            arrayStride: instanceMatrixSize,
            stepMode: "instance",
            attributes: [
              {
                shaderLocation: 2,
                offset: instanceMatrixOffset0,
                format: "float32x4",
              },
              {
                shaderLocation: 3,
                offset: instanceMatrixOffset1,
                format: "float32x4",
              },
              {
                shaderLocation: 4,
                offset: instanceMatrixOffset2,
                format: "float32x4",
              },
              {
                shaderLocation: 5,
                offset: instanceMatrixOffset3,
                format: "float32x4",
              },
            ],
          },
        ],
      },

      // No fragment stage: we only want the depth

      primitive: { topology: "triangle-list", cullMode: "back" },

      depthStencil: {
        format: ShadowMap.FORMAT,
        depthWriteEnabled: true,
        depthCompare: "less",
        // Starting values, to be tuned with the debug view (step 6)
        depthBias: 2,
        depthBiasSlopeScale: 2.0,
      },
    });

    super(device, pipeline);

    this.scene = scene;
    this.shadowMap = shadowMap;
    this.terrain = terrain;

    this.uniformBuffer = device.createBuffer({
      label: "Shadow uniforms (lightViewProj)",
      size: MAT4_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    // --- Write terrain data ---
    // Terrain vertices : 6 floats (3 position, 3 normal)

    // Vertex
    const terrainVertexCount = terrain.vertices.length / 6;
    this.terrainShadowVertices = new Float32Array(terrainVertexCount * 8);
    this.packTerrainVertices();

    this.terrainVertexBuffer = device.createBuffer({
      label: "Terrain shadow vertices",
      size: this.terrainShadowVertices.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    const vertexData = new Float32Array(this.terrainShadowVertices);
    device.queue.writeBuffer(this.terrainVertexBuffer, 0, vertexData);

    // Index
    this.terrainIndexCount = terrain.indices.length;
    this.terrainIndexBuffer = device.createBuffer({
      label: "Terrain shadow indices",
      size: terrain.indices.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    const indicesData = new Uint32Array(this.terrain.indices);
    device.queue.writeBuffer(this.terrainIndexBuffer, 0, indicesData);

    const identityMatrix = new Float32Array([
      1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1,
    ]);

    this.terrainInstanceBuffer = device.createBuffer({
      label: "Terrain shadow identity instance",
      size: MAT4_BYTES,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });

    device.queue.writeBuffer(this.terrainInstanceBuffer, 0, identityMatrix);
    // ---

    this.bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: this.uniformBuffer } }],
    });
  }

  // TODO Create intermetiate class to implement Passes using scene that needs to sync at 'update' call
  update(frame: FrameContext) {
    writeBuffer(this.device, this.uniformBuffer, 0, frame.shadow.viewProj);

    this.syncBrickWall();
    this.syncTerrain();
  }

  private syncTerrain() {
    this.terrain.updateFromWall(this.scene.brickWall);

    if (this.uploadedTerrainVersion !== this.terrain.version) {
      this.packTerrainVertices();

      const vertexData = new Float32Array(this.terrainShadowVertices);
      this.device.queue.writeBuffer(this.terrainVertexBuffer, 0, vertexData);

      this.uploadedTerrainVersion = this.terrain.version;
    }
  }

  /** Same idea as SceneRasterPass: re-upload only when the wall changed. */
  private syncBrickWall() {
    const wall = this.scene.brickWall;
    if (!wall) return;

    if (!this.wallMesh) {
      this.wallMesh = new InstancedMesh(
        this.device,
        wall.geometry,
        wall.vertexCount,
      );
    }
    if (wall.version !== this.wallVersion) {
      this.wallMesh.updateInstances(wall.getInstanceData());
      this.wallVersion = wall.version;
    }
  }

  private packTerrainVertices() {
    const source = this.terrain.vertices;

    for (let i = 0; i < source.length / 6; i++) {
      const src = i * 6;
      const dst = i * 8;

      this.terrainShadowVertices[dst] = source[src];
      this.terrainShadowVertices[dst + 1] = source[src + 1];
      this.terrainShadowVertices[dst + 2] = source[src + 2];

      this.terrainShadowVertices[dst + 3] = source[src + 3];
      this.terrainShadowVertices[dst + 4] = source[src + 4];
      this.terrainShadowVertices[dst + 5] = source[src + 5];

      this.terrainShadowVertices[dst + 6] = 0;
      this.terrainShadowVertices[dst + 7] = 0;
    }
  }

  encode(encoder: GPUCommandEncoder) {
    // Always clear, even with nothing to draw: an empty map means "all lit"
    const pass = this.begin(encoder, {
      label: "Shadow Pass",
      colorAttachments: [],
      depthStencilAttachment: {
        view: this.shadowMap.view,
        depthClearValue: 1.0,
        depthLoadOp: "clear",
        depthStoreOp: "store",
      },
    });
    pass.setBindGroup(0, this.bindGroup);

    // Terrain
    pass.setVertexBuffer(0, this.terrainVertexBuffer);
    pass.setVertexBuffer(1, this.terrainInstanceBuffer);
    pass.setIndexBuffer(this.terrainIndexBuffer, "uint32");

    pass.drawIndexed(this.terrainIndexCount);
    // Wall
    this.wallMesh?.draw(pass);

    pass.end();
  }

  dispose() {
    this.wallMesh?.destroy();
    this.terrainVertexBuffer.destroy();
    this.terrainIndexBuffer.destroy();
    this.uniformBuffer.destroy();
  }
}

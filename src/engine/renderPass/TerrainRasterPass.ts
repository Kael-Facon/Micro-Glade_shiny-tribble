import shader from "../../shaders/terrain.wgsl";

import type { Terrain } from "../../scene/terrain";
import type GBuffer from "../buffers/G-Buffer";
import type DepthBuffer from "../buffers/DepthBuffer";
import type { FrameContext } from "../FrameContext";
import { Scene } from "../../scene/scene";

import { MAT4_BYTES, writeBuffer } from "../gpuUtils";
import RenderPass from "./RenderPass";

export class TerrainRasterPass extends RenderPass {
  private readonly terrain: Terrain;
  private readonly gbuffer: GBuffer;
  private readonly depth: DepthBuffer;

  private readonly vertexBuffer: GPUBuffer;
  private readonly indexBuffer: GPUBuffer;
  private readonly indexCount: number;

  private readonly uniformBuffer: GPUBuffer;
  private readonly bindGroup: GPUBindGroup;

  private readonly scene: Scene;
  private uploadedTerrainVersion = -1;

  constructor(
    device: GPUDevice,
    terrain: Terrain,
    scene: Scene,
    gbuffer: GBuffer,
    depth: DepthBuffer,
  ) {
    const module = device.createShaderModule({
      label: "Terrain Raster Shader",
      code: shader,
    });

    const pipeline = device.createRenderPipeline({
      label: "Terrain Raster Pipeline",
      layout: "auto",

      vertex: {
        module,
        entryPoint: "vs_main",
        buffers: [
          {
            arrayStride: 6 * 4,
            attributes: [
              {
                shaderLocation: 0,
                offset: 0,
                format: "float32x3",
              },
              {
                shaderLocation: 1,
                offset: 3 * 4,
                format: "float32x3",
              },
            ],
          },
        ],
      },

      fragment: {
        module,
        entryPoint: "fs_main",
        targets: [
          { format: gbuffer.targets[0].format },
          { format: gbuffer.targets[1].format },
        ],
      },

      primitive: {
        topology: "triangle-list",
        cullMode: "back",
      },

      depthStencil: {
        format: "depth24plus",
        depthWriteEnabled: true,
        depthCompare: "less",
      },
    });

    super(device, pipeline);

    this.scene = scene;
    this.terrain = terrain;
    this.gbuffer = gbuffer;
    this.depth = depth;

    // Upload static terrain geometry.
    this.vertexBuffer = device.createBuffer({
      label: "Terrain Vertex Buffer",
      size: this.terrain.vertices.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      mappedAtCreation: true,
    });

    new Float32Array(this.vertexBuffer.getMappedRange()).set(
      this.terrain.vertices,
    );

    this.vertexBuffer.unmap();

    this.indexBuffer = device.createBuffer({
      label: "Terrain Index Buffer",
      size: this.terrain.indices.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
      mappedAtCreation: true,
    });

    new Uint32Array(this.indexBuffer.getMappedRange()).set(
      this.terrain.indices,
    );

    this.indexBuffer.unmap();

    this.indexCount = this.terrain.indices.length;

    // Camera uniform.
    this.uniformBuffer = device.createBuffer({
      label: "Terrain Camera Uniform",
      size: MAT4_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        {
          binding: 0,
          resource: { buffer: this.uniformBuffer },
        },
      ],
    });
  }

  update(frame: FrameContext) {
    writeBuffer(this.device, this.uniformBuffer, 0, frame.camera.viewProj);
    this.syncTerrain();
  }

  private syncTerrain() {
    // Recompute terrain only when the wall has changed
    this.terrain.updateFromWall(this.scene.brickWall);

    if (this.terrain.version !== this.uploadedTerrainVersion) {
      // Upload recompute terrain
      const vertexData = new Float32Array(this.terrain.vertices);
      this.device.queue.writeBuffer(this.vertexBuffer, 0, vertexData);

      this.uploadedTerrainVersion = this.terrain.version;
    }
  }

  encode(encoder: GPUCommandEncoder) {
    const pass = this.begin(encoder, {
      label: "Terrain Raster Pass",

      colorAttachments: this.gbuffer.getColorAttachments(),

      depthStencilAttachment: {
        view: this.depth.view,
        depthClearValue: 1.0,
        depthLoadOp: "clear",
        depthStoreOp: "store",
      },
    });

    pass.setBindGroup(0, this.bindGroup);
    pass.setVertexBuffer(0, this.vertexBuffer);
    pass.setIndexBuffer(this.indexBuffer, "uint32");

    pass.drawIndexed(this.indexCount);

    pass.end();
  }

  dispose() {
    this.vertexBuffer.destroy();
    this.indexBuffer.destroy();
    this.uniformBuffer.destroy();
  }
}

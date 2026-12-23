import {
  instanceMatrixOffset0,
  instanceMatrixOffset1,
  instanceMatrixOffset2,
  instanceMatrixOffset3,
  instanceMatrixSize,
  vertexNormalOffset,
  vertexPositionOffset,
  vertexSize,
} from "../../scene/object";
import type { Scene } from "../../scene/scene";

import shader from "../../shaders/instanced_cube.wgsl";
import type GBuffer from "../buffers/G-Buffer";
import type DepthBuffer from "../buffers/DepthBuffer";
import type { FrameContext } from "../FrameContext";
import { InstancedMesh } from "../InstancedMesh";
import { MAT4_BYTES, writeBuffer } from "../gpuUtils";
import RenderPass from "./RenderPass";

export class SceneRasterPass extends RenderPass {
  private readonly uniformBuffer: GPUBuffer;
  private readonly uniformBindGroup: GPUBindGroup;
  private readonly scene: Scene;
  private readonly gbuffer: GBuffer;
  private readonly depth: DepthBuffer;

  private wallMesh: InstancedMesh | undefined;
  private wallVersion = -1;

  constructor(
    device: GPUDevice,
    scene: Scene,
    gbuffer: GBuffer,
    depth: DepthBuffer,
  ) {
    const module = device.createShaderModule({
      label: "Scene Raster Shader Module",
      code: shader,
    });

    const pipeline = device.createRenderPipeline({
      label: "Scene Raster pipeline (instancing)",
      layout: "auto",

      vertex: {
        module,
        entryPoint: "vs_main",
        buffers: [
          {
            arrayStride: vertexSize,
            attributes: [
              {
                shaderLocation: 0,
                offset: vertexPositionOffset,
                format: "float32x3",
              },
              {
                shaderLocation: 1,
                offset: vertexNormalOffset,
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

      fragment: {
        module,
        entryPoint: "fs_main",
        targets: [
          { format: gbuffer.targets[0].format },
          { format: gbuffer.targets[1].format },
        ],
      },

      primitive: { topology: "triangle-list", cullMode: "back" },

      depthStencil: {
        depthWriteEnabled: true,
        depthCompare: "less",
        format: "depth24plus",
      },
    });

    super(device, pipeline);

    this.scene = scene;
    this.gbuffer = gbuffer;
    this.depth = depth;

    this.uniformBuffer = device.createBuffer({
      label: "Raster uniforms (viewProj)",
      size: MAT4_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.uniformBindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: this.uniformBuffer } }],
    });
  }

  update(frame: FrameContext) {
    writeBuffer(this.device, this.uniformBuffer, 0, frame.camera.viewProj);
    this.syncBrickWall();
  }

  /** Re-uploads the wall instances only when the wall actually changed. */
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

  encode(encoder: GPUCommandEncoder) {
    const pass = this.begin(encoder, {
      label: "Scene Raster Pass",
      colorAttachments: this.gbuffer.getColorAttachments("load"),
      depthStencilAttachment: {
        view: this.depth.view,
        depthClearValue: 1.0,
        // depthLoadOp: "clear",
        depthLoadOp: "load",
        depthStoreOp: "store",
      },
    });
    pass.setBindGroup(0, this.uniformBindGroup);
    this.wallMesh?.draw(pass);
    pass.end();
  }

  dispose() {
    this.wallMesh?.destroy();
    this.uniformBuffer.destroy();
  }
}

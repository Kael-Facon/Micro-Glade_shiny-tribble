import shader from "../../shaders/wallPreview.wgsl";
import type { Scene } from "../../scene/scene";
import type RenderTarget from "../buffers/RenderTarget";
import type DepthBuffer from "../buffers/DepthBuffer";
import type { FrameContext } from "../FrameContext";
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
import { InstancedMesh } from "../InstancedMesh";
import { MAT4_BYTES, writeBuffer } from "../gpuUtils";
import RenderPass from "./RenderPass";

export class WallPreviewPass extends RenderPass {
  private readonly scene: Scene;
  private readonly target: RenderTarget;
  private readonly depth: DepthBuffer;

  private readonly uniformBuffer: GPUBuffer;
  private readonly bindGroup: GPUBindGroup;

  private previewMesh: InstancedMesh | undefined;
  private previewVersion = -1;
  private previewWall: Scene["previewWall"] = undefined;

  constructor(
    device: GPUDevice,
    scene: Scene,
    target: RenderTarget,
    depth: DepthBuffer,
  ) {
    const module = device.createShaderModule({
      label: "Wall Preview Shader",
      code: shader,
    });

    const pipeline = device.createRenderPipeline({
      label: "Wall Preview Pipeline",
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
          {
            format: target.format,
            blend: {
              color: {
                srcFactor: "src-alpha",
                dstFactor: "one-minus-src-alpha",
                operation: "add",
              },
              alpha: {
                srcFactor: "one",
                dstFactor: "one-minus-src-alpha",
                operation: "add",
              },
            },
          },
        ],
      },

      primitive: {
        topology: "triangle-list",
        cullMode: "back",
      },

      depthStencil: {
        format: "depth24plus",
        depthWriteEnabled: false,
        depthCompare: "less-equal",
      },
    });

    super(device, pipeline);

    this.scene = scene;
    this.target = target;
    this.depth = depth;

    this.uniformBuffer = device.createBuffer({
      label: "Wall Preview Uniforms",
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

    const wall = this.scene.previewEnabled ? this.scene.previewWall : undefined;

    if (wall !== this.previewWall) {
      this.previewMesh?.destroy();
      this.previewMesh = undefined;
      this.previewWall = wall;
      this.previewVersion = -1;
    }

    if (!wall) return;

    if (!this.previewMesh) {
      this.previewMesh = new InstancedMesh(
        this.device,
        wall.geometry,
        wall.vertexCount,
      );
    }

    if (wall.version !== this.previewVersion) {
      this.previewMesh.updateInstances(wall.getInstanceData());
      this.previewVersion = wall.version;
    }
  }

  encode(encoder: GPUCommandEncoder) {
    if (!this.previewMesh || this.previewMesh.instanceCount === 0) return;

    const pass = this.begin(encoder, {
      label: "Wall Preview Pass",
      colorAttachments: [
        {
          view: this.target.view,
          loadOp: "load",
          storeOp: "store",
        },
      ],
      depthStencilAttachment: {
        view: this.depth.viewB,
        depthLoadOp: "load",
        depthStoreOp: "store",
      },
    });

    pass.setBindGroup(0, this.bindGroup);
    this.previewMesh.draw(pass);
    pass.end();
  }

  dispose() {
    this.previewMesh?.destroy();
    this.uniformBuffer.destroy();
  }
}

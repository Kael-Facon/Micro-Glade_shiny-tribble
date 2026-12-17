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

/** Depth-only pass: renders every shadow caster from the light's point of view. */
export class ShadowPass extends RenderPass {
  private readonly scene: Scene;
  private readonly shadowMap: ShadowMap;
  private readonly uniformBuffer: GPUBuffer;
  private readonly bindGroup: GPUBindGroup;

  private wallMesh: InstancedMesh | undefined;
  private wallVersion = -1;

  constructor(device: GPUDevice, scene: Scene, shadowMap: ShadowMap) {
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

    this.uniformBuffer = device.createBuffer({
      label: "Shadow uniforms (lightViewProj)",
      size: MAT4_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: this.uniformBuffer } }],
    });
  }

  update(frame: FrameContext) {
    writeBuffer(this.device, this.uniformBuffer, 0, frame.shadow.viewProj);
    this.syncBrickWall();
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
    this.wallMesh?.draw(pass);
    pass.end();
  }

  dispose() {
    this.wallMesh?.destroy();
    this.uniformBuffer.destroy();
  }
}

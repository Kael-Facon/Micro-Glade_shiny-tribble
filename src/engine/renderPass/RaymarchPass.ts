import rayMarcherShader from "../../shaders/rayMarcher.wgsl";
import type GBuffer from "../buffers/G-Buffer";
import type DepthBuffer from "../buffers/DepthBufferSwap";
import type { FrameContext } from "../FrameContext";
import { MAT4_BYTES, writeBuffer } from "../gpuUtils";
import RenderPass from "./RenderPass";

export class SceneRayMarcherPass extends RenderPass {
  private readonly uniformBuffer: GPUBuffer;
  private bindGroup: GPUBindGroup;
  private bindGroupLayout: GPUBindGroupLayout;
  private readonly gbuffer: GBuffer;
  private readonly depth: DepthBuffer;

  constructor(device: GPUDevice, gbuffer: GBuffer, depth: DepthBuffer) {
    const module = device.createShaderModule({
      label: "Scene RayMarcher Shader Module",
      code: rayMarcherShader,
    });

    const bindGroupLayout = device.createBindGroupLayout({
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.FRAGMENT,
          texture: { sampleType: "depth", viewDimension: "2d" },
        },
        {
          binding: 1,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: "uniform" },
        },
      ],
    });

    const pipeline = device.createRenderPipeline({
      label: "Ray-Marching",
      layout: device.createPipelineLayout({
        bindGroupLayouts: [bindGroupLayout],
      }),
      vertex: { module, entryPoint: "vs" },
      fragment: {
        module,
        entryPoint: "fs_main",
        targets: [
          { format: gbuffer.targets[0].format },
          { format: gbuffer.targets[1].format },
        ],
      },
      depthStencil: {
        depthWriteEnabled: true,
        depthCompare: "less",
        format: "depth24plus",
      },
    });

    super(device, pipeline);

    this.gbuffer = gbuffer;
    this.depth = depth;

    // invView + invProj + viewProj (3 mat4) + camera position (vec4)
    this.uniformBuffer = device.createBuffer({
      label: "Raymarcher uniform buffer",
      size: MAT4_BYTES * 3 + 4 * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.bindGroupLayout = bindGroupLayout;
    this.bindGroup = this.createBindGroup();
  }

  private createBindGroup(): GPUBindGroup {
    return this.device.createBindGroup({
      layout: this.bindGroupLayout,
      entries: [
        { binding: 0, resource: this.depth.viewA }, // read the raster depth
        { binding: 1, resource: { buffer: this.uniformBuffer } },
      ],
    });
  }

  resize() {
    this.bindGroup = this.createBindGroup();
  }

  update({ camera }: FrameContext) {
    const write = (offset: number, data: Float32Array) =>
      writeBuffer(this.device, this.uniformBuffer, offset, data);

    write(0, camera.invView);
    write(MAT4_BYTES, camera.invProj);
    write(MAT4_BYTES * 2, camera.viewProj);
    write(MAT4_BYTES * 3, camera.position);
  }

  encode(encoder: GPUCommandEncoder) {
    const pass = this.begin(encoder, {
      label: "Scene RayMarcher Pass",
      colorAttachments: this.gbuffer.getColorAttachments("load"),
      depthStencilAttachment: {
        view: this.depth.viewB, // write into the copy
        depthLoadOp: "load",
        depthStoreOp: "store",
      },
    });
    pass.setBindGroup(0, this.bindGroup);
    pass.draw(3);
    pass.end();
  }

  dispose() {
    this.uniformBuffer.destroy();
  }
}

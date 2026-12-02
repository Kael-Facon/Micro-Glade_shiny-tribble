import lightingShader from "../../shaders/deffered_lighting.wgsl";
import type { LightingState } from "../../state/lightingState";

import type GBuffer from "../buffers/G-Buffer";
import type DepthBuffer from "../buffers/DepthBuffer";
import type RenderTarget from "../buffers/RenderTarget";
import { writeBuffer } from "../gpuUtils";
import RenderPass from "./RenderPass";

class SceneLightingPass extends RenderPass {
  private readonly bindGroup: GPUBindGroup;
  private readonly uniformBuffer: GPUBuffer;
  private readonly renderTarget: RenderTarget;
  private readonly state: LightingState;

  constructor(
    device: GPUDevice,
    gbuffer: GBuffer,
    depth: DepthBuffer,
    renderTarget: RenderTarget,
    state: LightingState,
  ) {
    const module = device.createShaderModule({
      label: "Scene Deffered Lighting Shader Module",
      code: lightingShader,
    });

    const bindGroupLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        {
          binding: 2,
          visibility: GPUShaderStage.FRAGMENT,
          texture: { sampleType: "depth", viewDimension: "2d" },
        },
        {
          binding: 3,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: "uniform" },
        },
      ],
    });

    const pipeline = device.createRenderPipeline({
      label: "Lighting Pipeline",
      layout: device.createPipelineLayout({
        bindGroupLayouts: [bindGroupLayout],
      }),
      vertex: { module, entryPoint: "vs" },
      fragment: {
        module,
        entryPoint: "fs_main",
        targets: [{ format: renderTarget.format }],
      },
    });

    super(device, pipeline);

    this.renderTarget = renderTarget;
    this.state = state;

    this.uniformBuffer = device.createBuffer({
      label: "Lighting uniform values",
      size: state.data.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.bindGroup = device.createBindGroup({
      layout: bindGroupLayout,
      entries: [
        { binding: 0, resource: gbuffer.targets[0].view },
        { binding: 1, resource: gbuffer.targets[1].view },
        { binding: 2, resource: depth.viewB },
        { binding: 3, resource: { buffer: this.uniformBuffer } },
      ],
    });
  }

  update() {
    writeBuffer(this.device, this.uniformBuffer, 0, this.state.data);
  }

  encode(encoder: GPUCommandEncoder) {
    const pass = this.begin(encoder, {
      label: "Scene Lighting Pass",
      colorAttachments: [
        {
          view: this.renderTarget.view,
          loadOp: "clear",
          storeOp: "store",
          clearValue: { r: 0, g: 0, b: 0, a: 1 },
        },
      ],
    });
    pass.setBindGroup(0, this.bindGroup);
    pass.draw(3);
    pass.end();
  }

  dispose() {
    this.uniformBuffer.destroy();
  }
}

export default SceneLightingPass;

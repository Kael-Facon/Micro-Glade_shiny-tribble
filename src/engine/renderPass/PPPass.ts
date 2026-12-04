import ppShader from "../../shaders/pp.wgsl";
import type { PostProcessState } from "../../state/postProcessState";
import type RenderTarget from "../buffers/RenderTarget";
import { writeBuffer } from "../gpuUtils";
import RenderPass from "./RenderPass";

export class PostProcessPass extends RenderPass {
  private readonly uniformBuffer: GPUBuffer;
  private bindGroup: GPUBindGroup;
  private readonly bindGroupLayout: GPUBindGroupLayout;
  private readonly sampler: GPUSampler;
  private readonly source: RenderTarget;
  private readonly state: PostProcessState;
  private readonly getOutput: () => GPUTexture;

  constructor(
    device: GPUDevice,
    state: PostProcessState,
    source: RenderTarget,
    outputFormat: GPUTextureFormat,
    // The swap-chain texture changes every frame, so it is fetched lazily
    getOutput: () => GPUTexture,
  ) {
    const module = device.createShaderModule({
      label: "PP cube shader",
      code: ppShader,
    });

    const bindGroupLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
        {
          binding: 2,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: "uniform" },
        },
      ],
    });

    const pipeline = device.createRenderPipeline({
      label: "Post-Process",
      layout: device.createPipelineLayout({
        bindGroupLayouts: [bindGroupLayout],
      }),
      vertex: { module, entryPoint: "vs" },
      fragment: {
        module,
        entryPoint: "fs2d",
        targets: [{ format: outputFormat }],
      },
    });

    super(device, pipeline);

    this.source = source;
    this.bindGroupLayout = bindGroupLayout;
    this.state = state;
    this.getOutput = getOutput;

    this.uniformBuffer = device.createBuffer({
      label: "Post-Process uniform values",
      size: state.data.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.sampler = device.createSampler({
      minFilter: "linear",
      magFilter: "linear",
    });

    this.bindGroup = this.createBindGroup();
  }

  private createBindGroup(): GPUBindGroup {
    return this.device.createBindGroup({
      layout: this.bindGroupLayout,
      entries: [
        { binding: 0, resource: this.source.view },
        { binding: 1, resource: this.sampler },
        { binding: 2, resource: { buffer: this.uniformBuffer } },
      ],
    });
  }

  resize() {
    this.bindGroup = this.createBindGroup();
  }

  update() {
    writeBuffer(this.device, this.uniformBuffer, 0, this.state.data);
  }

  encode(encoder: GPUCommandEncoder) {
    const pass = this.begin(encoder, {
      label: "Post-process render pass",
      colorAttachments: [
        {
          view: this.getOutput().createView(),
          loadOp: "clear",
          storeOp: "store",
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

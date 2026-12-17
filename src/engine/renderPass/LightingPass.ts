import lightingShader from "../../shaders/deffered_lighting.wgsl";
import type { LightingState } from "../../state/lightingState";

import type GBuffer from "../buffers/G-Buffer";
import type DepthBuffer from "../buffers/DepthBuffer";
import type RenderTarget from "../buffers/RenderTarget";
import { MAT4_BYTES, writeBuffer } from "../gpuUtils";
import RenderPass from "./RenderPass";
import type { FrameContext } from "../FrameContext";
import type ShadowMap from "../buffers/ShadowMap";

// invView + invProj (2 mat4) + camera position (vec4)
const CAMERA_UNIFORM_BYTES = MAT4_BYTES * 2 + 4 * 4;

class SceneLightingPass extends RenderPass {
  private bindGroup: GPUBindGroup;
  private readonly bindGroupLayout: GPUBindGroupLayout;
  private readonly gbuffer: GBuffer;
  private readonly depth: DepthBuffer;
  private readonly uniformBuffer: GPUBuffer;
  private readonly cameraBuffer: GPUBuffer;
  private readonly lightBuffer: GPUBuffer;
  private readonly shadowBuffer: GPUBuffer;
  private readonly shadowMap: ShadowMap;
  private readonly renderTarget: RenderTarget;
  private readonly state: LightingState;

  constructor(
    device: GPUDevice,
    gbuffer: GBuffer,
    depth: DepthBuffer,
    renderTarget: RenderTarget,
    state: LightingState,
    shadowMap: ShadowMap,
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
        {
          binding: 4,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: "uniform" },
        },
        {
          binding: 5,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: "uniform" },
        },
        {
          binding: 6,
          visibility: GPUShaderStage.FRAGMENT,
          buffer: { type: "uniform" },
        },
        {
          binding: 7,
          visibility: GPUShaderStage.FRAGMENT,
          texture: { sampleType: "depth", viewDimension: "2d" },
        },
        {
          binding: 8,
          visibility: GPUShaderStage.FRAGMENT,
          sampler: { type: "comparison" },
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
    this.gbuffer = gbuffer;
    this.depth = depth;
    this.bindGroupLayout = bindGroupLayout;
    this.state = state;
    this.shadowMap = shadowMap;

    this.uniformBuffer = device.createBuffer({
      label: "Lighting uniform values",
      size: state.data.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.cameraBuffer = device.createBuffer({
      label: "Lighting camera uniform values (invView + invProj + cameraPos)",
      size: CAMERA_UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.lightBuffer = device.createBuffer({
      label: "Lighting, Sun/Moon light uniform",
      size: 16 * 4, // 4 x vec4f, 4x4 matrix
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.UNIFORM,
    });

    this.shadowBuffer = device.createBuffer({
      label: "Lighting shadow map uniforms",
      size: 20 * 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    this.bindGroup = this.createBindGroup();
  }

  private createBindGroup(): GPUBindGroup {
    return this.device.createBindGroup({
      layout: this.bindGroupLayout,
      entries: [
        { binding: 0, resource: this.gbuffer.targets[0].view },
        { binding: 1, resource: this.gbuffer.targets[1].view },
        { binding: 2, resource: this.depth.viewB },
        { binding: 3, resource: { buffer: this.uniformBuffer } },
        { binding: 4, resource: { buffer: this.cameraBuffer } },
        { binding: 5, resource: { buffer: this.lightBuffer } },
        { binding: 6, resource: { buffer: this.shadowBuffer } },
        { binding: 7, resource: this.shadowMap.view },
        { binding: 8, resource: this.shadowMap.sampler },
      ],
    });
  }

  resize() {
    this.bindGroup = this.createBindGroup();
  }

  update({ camera, light, shadow }: FrameContext) {
    writeBuffer(this.device, this.uniformBuffer, 0, this.state.data);
    writeBuffer(this.device, this.lightBuffer, 0, light.data);
    writeBuffer(this.device, this.shadowBuffer, 0, shadow.data);

    writeBuffer(this.device, this.cameraBuffer, 0, camera.invView);
    writeBuffer(this.device, this.cameraBuffer, MAT4_BYTES, camera.invProj);
    writeBuffer(
      this.device,
      this.cameraBuffer,
      MAT4_BYTES * 2,
      camera.position,
    );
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
    this.cameraBuffer.destroy();
    this.lightBuffer.destroy();
    this.shadowBuffer.destroy();
  }
}

export default SceneLightingPass;

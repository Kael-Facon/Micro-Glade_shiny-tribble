import type { Scene } from "../../scene/scene";
import DepthBuffer from "../buffers/DepthBuffer";
import GBuffer from "../buffers/G-Buffer";
import RenderTarget from "../buffers/RenderTarget";
import SceneLightingPass from "./LightingPass";
import { SceneRayMarcherPass } from "./RaymarchPass";
import { SceneRasterPass } from "./SceneRasterPass";

import type { PostProcessState } from "../../state/postProcessState";
import { PostProcessPass } from "./PPPass";
import type { LightingState } from "../../state/lightingState";

export class Renderer {
    device: GPUDevice;
    target: RenderTarget;
    context: GPUCanvasContext;
    gbuffer: GBuffer;
    depth: DepthBuffer;

    RPass: SceneRasterPass;
    RMPass: SceneRayMarcherPass;
    LPass: SceneLightingPass;
    PPPass: PostProcessPass;

    constructor(
        device: GPUDevice,
        scene: Scene,
        context: GPUCanvasContext,
        format: GPUTextureFormat,
        LState: LightingState,
        PPState: PostProcessState,
    ) {
        this.device = device;
        this.context = context;

        this.target = new RenderTarget(
          device,
          context.canvas.width,
          context.canvas.height,
          'rgba8unorm',
          GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        ) 
        
        this.gbuffer = new GBuffer(device, context.canvas.width, context.canvas.height);
        this.depth = new DepthBuffer(device, context.canvas.width, context.canvas.height);

        this.RPass = new SceneRasterPass(device, scene, this.gbuffer);
        this.RMPass = new SceneRayMarcherPass(device, this.gbuffer, this.depth.depthA);
        this.LPass = new SceneLightingPass(device, this.gbuffer, this.depth.depthB, this.target, LState);
        this.PPPass = new PostProcessPass(device, PPState, this.target.texture, /*context.getCurrentTexture().*/format);
    }

  render() {
    const encoder = this.device.createCommandEncoder();
    
    // Use Pipeline
    this.RPass.render(encoder, this.gbuffer, this.depth.depthA);

    encoder.copyTextureToTexture(
      { texture: this.depth.depthA },
      { texture: this.depth.depthB },
      [
        this.context.canvas.width,
        this.context.canvas.height,
      ]
    );
    
    this.RMPass.render(encoder, this.gbuffer, this.depth.depthB);
    this.LPass.render(encoder, this.target.texture);
    this.PPPass.addPass(encoder, this.context.getCurrentTexture());

    this.device.queue.submit([encoder.finish()]);
  }
}
import type { Scene } from "../../scene/scene";
import DepthBuffer from "../buffers/DepthBuffer";
import GBuffer from "../buffers/G-Buffer";
import RenderTarget from "../buffers/RenderTarget";
import SceneLightingPass from "./LightingPass";
import { SceneRayMarcherPass } from "./RaymarchPass";
import { SceneRasterPass } from "./SceneRasterPass";

export class Renderer {
    device: GPUDevice;
    target: RenderTarget;
    gbuffer: GBuffer;
    depth: DepthBuffer;

    rasterPass: SceneRasterPass;
    raymarcherPass: SceneRayMarcherPass;
    lightingPass: SceneLightingPass;

    constructor(
        device: GPUDevice,
        renderTarget: RenderTarget,
        scene: Scene,
        width: number,
        height: number,
    ) {
        this.device = device;
        this.target = renderTarget;

        this.gbuffer = new GBuffer(device, width, height);
        this.depth = new DepthBuffer(device, width, height);

        // pipelines created elsewhere
        this.rasterPass = new SceneRasterPass(device, scene, this.gbuffer);
        this.raymarcherPass = new SceneRayMarcherPass(device, this.gbuffer, this.depth.depthA);
        this.lightingPass = new SceneLightingPass(device, this.gbuffer, this.depth, this.target);
    }

  render() {
    const encoder = this.device.createCommandEncoder();

    // PASS 1 — Raster
    this.rasterPass.render(
      encoder,
      this.gbuffer,
      this.depth.viewA // write for RayMarcher to read
    );

    // PASS 2 — Raymarch
    this.raymarcherPass.render(
      encoder,
      this.gbuffer,
      this.depth.depthB  // write
    );    

    // PASS 3 — Lighting
    this.lightingPass.render(
      encoder,
      this.target.texture
    );

    this.device.queue.submit([encoder.finish()]);
  }
}

import type { PostProcessState } from "../../state/postProcessState";
import { PostProcessPass } from "./PPPass";

export class RendererOld {
    device: GPUDevice;
    target: RenderTarget;
    context: GPUCanvasContext;
    gbuffer: GBuffer;
    depth: DepthBuffer;

    // SRenderer: sceneRenderer;
    RPass: SceneRasterPass;
    
    // RMRenderer: RayMarchingRenderer;
    RMPass: SceneRayMarcherPass;
    
    LPass: SceneLightingPass;
    
    PPPass: PostProcessPass;
    // PPRenderer: PostProcessRenderer;

    constructor(
        device: GPUDevice,
        scene: Scene,
        context: GPUCanvasContext,
        format: GPUTextureFormat,
        PPState: PostProcessState,
    ) {
        this.device = device;
        this.context = context;

        // this.target = new RenderTarget(context);

        this.target = new RenderTarget(
          device,
          context.canvas.width,
          context.canvas.height,
          'rgba8unorm',
          GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
        ) 
        
        this.gbuffer = new GBuffer(device, context.canvas.width, context.canvas.height);
        this.depth = new DepthBuffer(device, context.canvas.width, context.canvas.height);

        // this.target = new RenderTarget(context);

        // pipelines created elsewhere
        // this.SRenderer = new sceneRenderer(device, scene, this.gbuffer);
        this.RPass = new SceneRasterPass(device, scene, this.gbuffer);
        
        // this.RMRenderer = new RayMarchingRenderer(device, context, this.depth.depthA);//, format);//, scene);
        this.RMPass = new SceneRayMarcherPass(device, this.gbuffer, this.depth.depthA);//, format);//, scene);
        
        this.LPass = new SceneLightingPass(device, this.gbuffer, this.depth.depthB, this.target);//, format);//, scene);
        
        // this.PPRender = new PostProcessRenderer(device, context, context.getCurrentTexture().format, PPState);
        this.PPPass = new PostProcessPass(device, PPState, this.target.texture, context.getCurrentTexture().format);
    }

  render() {
    const encoder = this.device.createCommandEncoder();
    
    // Use Pipeline
    // this.SRenderer.addPass(encoder, this.gbuffer, this.depth.depthA);
    this.RPass.render(encoder, this.gbuffer, this.depth.depthA);
    
    // this.RMRenderer.addPass(encoder, this.gbuffer.targets[0].texture);
    this.RMPass.render(encoder, this.gbuffer, this.depth.depthB);
    
    this.LPass.render(encoder, this.target.texture);
    
    // this.PPRender.addPass(encoder, this.context.getCurrentTexture());
    this.PPPass.addPass(encoder, this.context.getCurrentTexture());

    this.device.queue.submit([encoder.finish()]);
  }
}
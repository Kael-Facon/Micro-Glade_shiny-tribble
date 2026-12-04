/*import type { Scene } from "../../scene/scene";
import type { PostProcessState } from "../../state/postProcessState";
import type { LightingState } from "../../state/lightingState";
import DepthBuffer from "../buffers/DepthBuffer";
import GBuffer from "../buffers/G-Buffer";
import RenderTarget from "../buffers/RenderTarget";
import type { FrameContext } from "../FrameContext";
import type { Pass } from "./RenderPass";
import { DepthCopyPass } from "./DepthCopyPass";
import SceneLightingPass from "./LightingPass";
import { SceneRayMarcherPass } from "./RaymarchPass";
import { SceneRasterPass } from "./SceneRasterPass";
import { PostProcessPass } from "./PPPass";
import { WallPreviewPass } from "./WallPreviewPass";

 Builds the frame graph and runs it. Passes are executed in array order.
export class Renderer {
  private readonly device: GPUDevice;
  private readonly passes: Pass[];

  constructor(
    device: GPUDevice,
    scene: Scene,
    context: GPUCanvasContext,
    format: GPUTextureFormat,
    lState: LightingState,
    ppState: PostProcessState,
  ) {
    this.device = device;

    const { width, height } = context.canvas;

    const target = new RenderTarget(
      device,
      width,
      height,
      "rgba8unorm",
      GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    );
    const gbuffer = new GBuffer(device, width, height);
    const depth = new DepthBuffer(device, width, height);

    this.passes = [
      new SceneRasterPass(device, scene, gbuffer, depth),
      new DepthCopyPass(depth),
      new SceneRayMarcherPass(device, gbuffer, depth),
      new SceneLightingPass(device, gbuffer, depth, target, lState),

      new WallPreviewPass(device, scene, target, depth),

      new PostProcessPass(device, ppState, target, format, () =>
        context.getCurrentTexture(),
      ),
    ];
  }

  render(frame: FrameContext) {
    // 1. Upload data for every pass
    for (const pass of this.passes) pass.update?.(frame);

    // 2. Record and submit
    const encoder = this.device.createCommandEncoder();
    for (const pass of this.passes) pass.encode(encoder, frame);
    this.device.queue.submit([encoder.finish()]);
  }

  dispose() {
    for (const pass of this.passes) pass.dispose?.();
  }
}*/

import type { Scene } from "../../scene/scene";
import type { PostProcessState } from "../../state/postProcessState";
import type { LightingState } from "../../state/lightingState";
import DepthBuffer from "../buffers/DepthBuffer";
import GBuffer from "../buffers/G-Buffer";
import RenderTarget from "../buffers/RenderTarget";
import type { FrameContext } from "../FrameContext";
import type { Pass } from "./RenderPass";
import { DepthCopyPass } from "./DepthCopyPass";
import SceneLightingPass from "./LightingPass";
import { SceneRayMarcherPass } from "./RaymarchPass";
import { SceneRasterPass } from "./SceneRasterPass";
import { PostProcessPass } from "./PPPass";
import { WallPreviewPass } from "./WallPreviewPass";

/** Builds the frame graph and runs it. Passes are executed in array order. */
export class Renderer {
  private readonly device: GPUDevice;
  private readonly passes: Pass[];
  private readonly target: RenderTarget;
  private readonly gbuffer: GBuffer;
  private readonly depth: DepthBuffer;

  constructor(
    device: GPUDevice,
    scene: Scene,
    context: GPUCanvasContext,
    format: GPUTextureFormat,
    lState: LightingState,
    ppState: PostProcessState,
  ) {
    this.device = device;

    const { width, height } = context.canvas;

    const target = new RenderTarget(device, width, height, "rgba8unorm");
    const gbuffer = new GBuffer(device, width, height);
    const depth = new DepthBuffer(device, width, height);
    this.target = target;
    this.gbuffer = gbuffer;
    this.depth = depth;

    this.passes = [
      new SceneRasterPass(device, scene, gbuffer, depth),
      new DepthCopyPass(depth),
      new SceneRayMarcherPass(device, gbuffer, depth),
      new SceneLightingPass(device, gbuffer, depth, target, lState),

      new WallPreviewPass(device, scene, target, depth),

      new PostProcessPass(device, ppState, target, format, () =>
        context.getCurrentTexture(),
      ),
    ];
  }

  /**
   * Resizes every size-dependent texture, then lets the passes rebuild the
   * bind groups that reference them. No-op when the size is unchanged.
   */
  resize(width: number, height: number) {
    if (
      width === this.target.texture.width &&
      height === this.target.texture.height
    )
      return;

    this.target.resize(width, height);
    this.gbuffer.resize(width, height);
    this.depth.resize(width, height);

    for (const pass of this.passes) pass.resize?.();
  }

  render(frame: FrameContext) {
    // 1. Upload data for every pass
    for (const pass of this.passes) pass.update?.(frame);

    // 2. Record and submit
    const encoder = this.device.createCommandEncoder();
    for (const pass of this.passes) pass.encode(encoder, frame);
    this.device.queue.submit([encoder.finish()]);
  }

  dispose() {
    for (const pass of this.passes) pass.dispose?.();
    this.target.destroy();
    this.gbuffer.destroy();
    this.depth.destroy();
  }
}

import type DepthBuffer from "../buffers/DepthBufferSwap";
import type { Pass } from "./RenderPass";

/** Copies the raster depth (A) into B so the ray marcher can read A and write B. */
export class DepthCopyPass implements Pass {
  private readonly depth: DepthBuffer;

  constructor(depth: DepthBuffer) {
    this.depth = depth;
  }

  encode(encoder: GPUCommandEncoder) {
    const { depthA, depthB } = this.depth;
    encoder.copyTextureToTexture({ texture: depthA }, { texture: depthB }, [
      depthA.width,
      depthA.height,
    ]);
  }
}

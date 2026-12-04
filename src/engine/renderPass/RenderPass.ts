/* import type { FrameContext } from "../FrameContext";

/**  Anything the Renderer can run each frame. /
export interface Pass {
  /** Write uniforms / upload data (called before any encoding). /
  update?(frame: FrameContext): void;
  /** Record GPU commands. /
  encode(encoder: GPUCommandEncoder, frame: FrameContext): void;
  /** Resize any GPU resources owned by the pass. /
  resize?(): void;
  /** Release GPU resources owned by the pass. /
  dispose?(): void;
}

/** Base class for passes that own a render pipeline. /
abstract class RenderPass implements Pass {
  protected readonly device: GPUDevice;
  protected readonly pipeline: GPURenderPipeline;

  constructor(device: GPUDevice, pipeline: GPURenderPipeline) {
    this.device = device;
    this.pipeline = pipeline;
  }

  abstract encode(encoder: GPUCommandEncoder, frame: FrameContext): void;

  dispose(): void {}

  protected begin(
    encoder: GPUCommandEncoder,
    descriptor: GPURenderPassDescriptor,
  ) {
    const pass = encoder.beginRenderPass(descriptor);
    pass.setPipeline(this.pipeline);
    return pass;
  }
}

export default RenderPass;
*/

import type { FrameContext } from "../FrameContext";

/** Anything the Renderer can run each frame. */
export interface Pass {
  /** Write uniforms / upload data (called before any encoding). */
  update?(frame: FrameContext): void;
  /** Record GPU commands. */
  encode(encoder: GPUCommandEncoder, frame: FrameContext): void;
  /** Size-dependent textures were recreated: rebuild bind groups that use them. */
  resize?(): void;
  /** Release GPU resources owned by the pass. */
  dispose?(): void;
}

/** Base class for passes that own a render pipeline. */
abstract class RenderPass implements Pass {
  protected readonly device: GPUDevice;
  protected readonly pipeline: GPURenderPipeline;

  constructor(device: GPUDevice, pipeline: GPURenderPipeline) {
    this.device = device;
    this.pipeline = pipeline;
  }

  abstract encode(encoder: GPUCommandEncoder, frame: FrameContext): void;

  dispose(): void {}

  protected begin(
    encoder: GPUCommandEncoder,
    descriptor: GPURenderPassDescriptor,
  ) {
    const pass = encoder.beginRenderPass(descriptor);
    pass.setPipeline(this.pipeline);
    return pass;
  }
}

export default RenderPass;

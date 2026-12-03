import RenderTarget from "./RenderTarget";

class GBuffer {
  device: GPUDevice;
  targets: RenderTarget[];

  constructor(device: GPUDevice, width: number, height: number) {
    this.device = device;

    this.targets = [
      new RenderTarget(
        device,
        width,
        height,
        "rgba8unorm",
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      ),
      new RenderTarget(
        device,
        width,
        height,
        "rgba16float",
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      ),
    ];
  }

  getColorAttachments(
    load: GPULoadOp = "clear",
    store: GPUStoreOp = "store",
  ): Iterable<GPURenderPassColorAttachment> {
    return this.targets.map((t) => ({
      view: t.view,
      loadOp: load,
      storeOp: store,
      clearValue: { r: 0.5, g: 0.5, b: 0.5, a: 1 },
    }));
  }
}

export default GBuffer;

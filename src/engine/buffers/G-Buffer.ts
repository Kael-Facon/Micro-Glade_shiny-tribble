import RenderTarget from "./RenderTarget";

class GBuffer {
  device: GPUDevice;
  targets: RenderTarget[];

  constructor(device: GPUDevice, width: number, height: number) {
    this.device = device;

    this.targets = [
      // 0: albedo
      new RenderTarget(device, width, height, "rgba8unorm"),
      // 1: normal
      new RenderTarget(device, width, height, "rgba16float"),
    ];
  }

  resize(width: number, height: number) {
    this.targets.forEach((t) => t.resize(width, height));
  }

  destroy() {
    this.targets.forEach((t) => t.destroy());
  }

  getColorAttachments(
    load: GPULoadOp = "clear",
    store: GPUStoreOp = "store",
  ): Iterable<GPURenderPassColorAttachment> {
    return this.targets.map((t) => ({
      view: t.view, // read live: always the current view after a resize
      loadOp: load,
      storeOp: store,
      clearValue: { r: 0.5, g: 0.5, b: 0.5, a: 1 },
    }));
  }
}

export default GBuffer;

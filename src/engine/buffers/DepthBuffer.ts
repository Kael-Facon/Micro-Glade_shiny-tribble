class DepthBuffer {
  depth!: GPUTexture;
  view!: GPUTextureView;

  private readonly device: GPUDevice;

  constructor(device: GPUDevice, width: number, height: number) {
    this.device = device;
    this.allocate(width, height);
  }

  resize(width: number, height: number) {
    if (width === this.depth.width && height === this.depth.height) return;

    this.destroy();
    this.allocate(width, height);
  }

  destroy() {
    this.depth.destroy();
  }

  private allocate(width: number, height: number) {
    this.depth = this.device.createTexture({
      size: [width, height],
      format: "depth24plus",
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });

    this.view = this.depth.createView();
  }
}

export default DepthBuffer;

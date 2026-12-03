class DepthBuffer {
  depthA: GPUTexture;
  depthB: GPUTexture;

  viewA: GPUTextureView;
  viewB: GPUTextureView;

  constructor(device: GPUDevice, width: number, height: number) {
    this.depthA = device.createTexture({
      size: [width, height],
      format: "depth24plus",
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_SRC,
    });

    this.depthB = device.createTexture({
      size: [width, height],
      format: "depth24plus",
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST,
    });

    this.viewA = this.depthA.createView();
    this.viewB = this.depthB.createView();
  }
}

export default DepthBuffer;

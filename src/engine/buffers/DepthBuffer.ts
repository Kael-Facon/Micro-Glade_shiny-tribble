/*class DepthBuffer {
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
*/

/**
 * Two depth textures:
 *  - A: written by the raster pass, read by the ray marcher
 *  - B: copy of A, then written by the ray marcher, read by lighting
 */
class DepthBuffer {
  depthA!: GPUTexture;
  depthB!: GPUTexture;
  viewA!: GPUTextureView;
  viewB!: GPUTextureView;

  private readonly device: GPUDevice;

  constructor(device: GPUDevice, width: number, height: number) {
    this.device = device;
    this.allocate(width, height);
  }

  /** Recreates both textures/views. Anything holding the OLD views must be rebuilt. */
  resize(width: number, height: number) {
    if (width === this.depthA.width && height === this.depthA.height) return;
    this.destroy();
    this.allocate(width, height);
  }

  destroy() {
    this.depthA.destroy();
    this.depthB.destroy();
  }

  private allocate(width: number, height: number) {
    this.depthA = this.device.createTexture({
      size: [width, height],
      format: "depth24plus",
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_SRC,
    });

    this.depthB = this.device.createTexture({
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

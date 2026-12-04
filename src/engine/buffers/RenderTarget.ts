/*class RenderTarget {
  texture: GPUTexture;
  view: GPUTextureView;
  format: GPUTextureFormat;

  constructor(canvasContext: GPUCanvasContext);
  constructor(
    device: GPUDevice,
    width: number,
    height: number,
    format: GPUTextureFormat,
    usage: number,
  );
  constructor(
    device: GPUDevice | GPUCanvasContext,
    width?: number,
    height?: number,
    format?: GPUTextureFormat,
    usage?: number,
  ) {
    if (device instanceof GPUCanvasContext) {
      this.texture = device.getCurrentTexture();
      this.format = this.texture.format;
    }
    // TODO Very Ugly right underneath maybe find a way to avoid The constructor overload (or a better way to overload properly)
    else {
      this.format = format ?? "rgba8unorm";
      this.texture = device.createTexture({
        size: [width ?? 100, height ?? 100],
        format: this.format,
        usage: usage ?? GPUTextureUsage.COPY_DST,
      });
    }

    this.view = this.texture.createView();
  }
}

export default RenderTarget;
*/

const DEFAULT_USAGE =
  GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;

/** A 2D colour texture + its view that can be resized in place. */
class RenderTarget {
  texture!: GPUTexture;
  view!: GPUTextureView;
  readonly format: GPUTextureFormat;

  private readonly device: GPUDevice;
  private readonly usage: GPUTextureUsageFlags;

  constructor(
    device: GPUDevice,
    width: number,
    height: number,
    format: GPUTextureFormat = "rgba8unorm",
    usage: GPUTextureUsageFlags = DEFAULT_USAGE,
  ) {
    this.device = device;
    this.format = format;
    this.usage = usage;
    this.allocate(width, height);
  }

  /** Recreates the texture/view. Anything holding the OLD view must be rebuilt. */
  resize(width: number, height: number) {
    if (width === this.texture.width && height === this.texture.height) return;
    this.texture.destroy();
    this.allocate(width, height);
  }

  destroy() {
    this.texture.destroy();
  }

  private allocate(width: number, height: number) {
    this.texture = this.device.createTexture({
      size: [width, height],
      format: this.format,
      usage: this.usage,
    });
    this.view = this.texture.createView();
  }
}

export default RenderTarget;

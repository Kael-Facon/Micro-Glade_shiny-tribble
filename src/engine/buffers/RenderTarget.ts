class RenderTarget {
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

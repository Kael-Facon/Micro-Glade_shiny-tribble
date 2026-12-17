/**
 * Fixed-size depth texture rendered from the light's point of view,
 * plus the comparison sampler used to read it (hardware PCF).
 * Unlike the G-buffer, it does NOT follow the canvas size.
 */
class ShadowMap {
  static readonly FORMAT: GPUTextureFormat = "depth32float";

  readonly size: number;
  readonly texture: GPUTexture;
  readonly view: GPUTextureView;
  readonly sampler: GPUSampler;

  // TODO try different sizes (1024 -> 4096) to compare shadow quality
  constructor(device: GPUDevice, size = 2048) {
    this.size = size;

    this.texture = device.createTexture({
      label: "Shadow map",
      size: [size, size],
      format: ShadowMap.FORMAT,
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.view = this.texture.createView();

    // Comparison sampler: returns 0..1 "how lit is this point".
    // Linear filtering on a comparison sampler = free 2x2 PCF.
    this.sampler = device.createSampler({
      label: "Shadow comparison sampler",
      compare: "less",
      magFilter: "linear",
      minFilter: "linear",
      addressModeU: "clamp-to-edge",
      addressModeV: "clamp-to-edge",
    });
  }

  destroy() {
    this.texture.destroy();
  }
}

export default ShadowMap;

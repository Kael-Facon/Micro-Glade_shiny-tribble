export async function initWebGPU(canvas: HTMLCanvasElement) {
  if (!navigator.gpu) {
    throw new Error("WebGPU not supported");
  }

  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error("No GPU adapter");

  const device = await adapter.requestDevice();

  // Report unexpected device loss (a deliberate destroy() is not an error)
  device.lost.then((info) => {
    if (info.reason !== "destroyed") {
      console.error(`WebGPU device lost: ${info.message}`);
    }
  });

  const context = canvas.getContext("webgpu")!;
  const format = navigator.gpu.getPreferredCanvasFormat();

  // NOTE: the context is NOT configured here anymore.
  // The Engine configures it, so a device that is thrown away
  // (component unmounted during the async init) never touches the canvas.
  return { device, context, format };
}

export function configureContext(
  device: GPUDevice,
  context: GPUCanvasContext,
  format: GPUTextureFormat,
) {
  context.configure({
    device,
    format,
    alphaMode: "opaque",
  });
}
export const MAT4_BYTES = 4 * 4 * 4;

/** queue.writeBuffer for a typed array, honouring its byteOffset/byteLength. */
export function writeBuffer(
  device: GPUDevice,
  buffer: GPUBuffer,
  offset: number,
  data: Float32Array<ArrayBufferLike>,
) {
  device.queue.writeBuffer(
    buffer,
    offset,
    data.buffer as ArrayBuffer,
    data.byteOffset,
    data.byteLength,
  );
}

export function createVertexBuffer(
  device: GPUDevice,
  data: Float32Array<ArrayBuffer>,
  label?: string,
): GPUBuffer {
  const buffer = device.createBuffer({
    label,
    size: data.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    mappedAtCreation: true,
  });
  new Float32Array(buffer.getMappedRange()).set(data);
  buffer.unmap();
  return buffer;
}

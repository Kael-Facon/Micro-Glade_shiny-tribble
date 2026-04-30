class RenderPass {
    device: GPUDevice;
    pipeline: GPURenderPipeline;

    constructor(
        device: GPUDevice,
        pipeline: GPURenderPipeline,
    ) {
        this.device = device;
        this.pipeline = pipeline;
    }

    begin(
        encoder: GPUCommandEncoder,
        descriptor: GPURenderPassDescriptor,
    ) {
        const pass = encoder.beginRenderPass(descriptor);
        pass.setPipeline(this.pipeline);
        return pass;
    }
}

export default RenderPass;